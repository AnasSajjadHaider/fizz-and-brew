import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { tablesCache } from '../services/analyticsCache.js';

const CreateTableSchema = z.object({
  name: z.string().trim().min(1, 'Table code/name is required (e.g. T-07)').max(40),
  label: z.string().trim().max(80).optional(),
  capacity: z.coerce.number().int().min(1).max(100).optional(),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional(),
});

const UpdateTableSchema = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  label: z.string().trim().min(1).max(80).optional(),
  capacity: z.coerce.number().int().min(1).max(100).optional(),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional(),
  isActive: z.boolean().optional(),
});

const DEFAULT_TABLES = [
  { name: 'T-01', label: 'T-01 (Ground)', capacity: 4, sortOrder: 1 },
  { name: 'T-02', label: 'T-02 (Ground)', capacity: 4, sortOrder: 2 },
  { name: 'T-03', label: 'T-03 (Indoor)', capacity: 4, sortOrder: 3 },
  { name: 'T-04', label: 'T-04 (Indoor)', capacity: 4, sortOrder: 4 },
  { name: 'T-05', label: 'T-05 (Outdoor)', capacity: 6, sortOrder: 5 },
  { name: 'T-06', label: 'T-06 (Balcony)', capacity: 2, sortOrder: 6 },
];

const TABLE_SELECT = {
  id: true,
  name: true,
  label: true,
  capacity: true,
  sortOrder: true,
  isActive: true,
} as const;

export async function getTables(req: Request, res: Response) {
  try {
    const cached = tablesCache.get();
    if (cached) {
      return res.json({ success: true, tables: cached });
    }

    let tables = await prisma.diningTable.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      select: TABLE_SELECT,
    });

    // Auto-seed default tables if table directory is fresh
    if (tables.length === 0) {
      await prisma.diningTable.createMany({
        data: DEFAULT_TABLES.map((t) => ({ ...t, isActive: true })),
        skipDuplicates: true,
      });
      tables = await prisma.diningTable.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        select: TABLE_SELECT,
      });
      if (tables.length === 0) {
        await prisma.diningTable.updateMany({
          where: { name: { in: DEFAULT_TABLES.map((t) => t.name) } },
          data: { isActive: true },
        });
        tables = await prisma.diningTable.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
          select: TABLE_SELECT,
        });
      }
    }

    tablesCache.set(tables);
    return res.json({ success: true, tables });
  } catch (err: any) {
    console.error('Error in getTables:', err);
    return res.status(500).json({ error: 'Failed to fetch tables' });
  }
}

export async function createTable(req: Request, res: Response) {
  try {
    const parsed = CreateTableSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid table payload' });
    }
    const { name, label, capacity, sortOrder } = parsed.data;
    const cleanName = name.trim().toUpperCase();
    const cleanLabel = (label && label.trim()) || cleanName;

    // Check duplicate (including soft-deleted rows since `name` is @unique in DB)
    const existing = await prisma.diningTable.findUnique({
      where: { name: cleanName },
    });
    if (existing && existing.isActive) {
      return res.status(400).json({ error: `Table with name "${cleanName}" already exists` });
    }

    let finalSort = typeof sortOrder === 'number' ? sortOrder : undefined;
    if (finalSort === undefined) {
      const maxSort = await prisma.diningTable.findFirst({
        where: { isActive: true },
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      finalSort = (maxSort?.sortOrder ?? 0) + 1;
    }

    // Reactivate soft-deleted table instead of failing on @unique constraint
    const table = existing
      ? await prisma.diningTable.update({
          where: { id: existing.id },
          data: {
            label: cleanLabel,
            capacity: typeof capacity === 'number' && capacity > 0 ? capacity : 4,
            sortOrder: finalSort,
            isActive: true,
          },
        })
      : await prisma.diningTable.create({
          data: {
            name: cleanName,
            label: cleanLabel,
            capacity: typeof capacity === 'number' && capacity > 0 ? capacity : 4,
            sortOrder: finalSort,
            isActive: true,
          },
        });
    tablesCache.invalidate();

    return res.status(201).json({ success: true, table });
  } catch (err: any) {
    console.error('Error in createTable:', err);
    return res.status(500).json({ error: 'Failed to create table' });
  }
}

export async function updateTable(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const parsed = UpdateTableSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid table update payload' });
    }
    const { name, label, capacity, sortOrder, isActive } = parsed.data;
    const cleanName = name ? name.trim().toUpperCase() : undefined;

    if (cleanName) {
      const conflict = await prisma.diningTable.findFirst({
        where: { name: cleanName, NOT: { id } },
        select: { id: true, isActive: true },
      });
      if (conflict) {
        return res.status(400).json({
          error: conflict.isActive
            ? `Table with name "${cleanName}" already exists`
            : `Table code "${cleanName}" belongs to an archived table; add it as a new table to restore it.`,
        });
      }
    }

    const table = await prisma.diningTable.update({
      where: { id },
      data: {
        ...(cleanName !== undefined && { name: cleanName }),
        ...(label !== undefined && { label: label.trim() }),
        ...(capacity !== undefined && { capacity }),
        ...(sortOrder !== undefined && { sortOrder }),
        ...(isActive !== undefined && { isActive }),
      },
    });
    tablesCache.invalidate();

    return res.json({ success: true, table });
  } catch (err: any) {
    console.error('Error in updateTable:', err);
    if (err?.code === 'P2025') {
      return res.status(404).json({ error: 'Table not found' });
    }
    return res.status(500).json({ error: 'Failed to update table' });
  }
}

export async function deleteTable(req: Request, res: Response) {
  try {
    const { id } = req.params;
    // Soft delete to protect past orders
    await prisma.diningTable.update({
      where: { id },
      data: { isActive: false },
    });
    tablesCache.invalidate();

    return res.json({ success: true, message: 'Table removed successfully' });
  } catch (err: any) {
    console.error('Error in deleteTable:', err);
    return res.status(500).json({ error: 'Failed to delete table' });
  }
}

