import { Request, Response } from 'express';
import { prisma } from '../db/prisma.js';
import { tablesCache } from '../services/analyticsCache.js';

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
    return res.status(500).json({ error: 'Failed to fetch tables', details: err.message });
  }
}

export async function createTable(req: Request, res: Response) {
  try {
    const { name, label, capacity, sortOrder } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Table code/name is required (e.g. T-07)' });
    }
    const cleanName = name.trim().toUpperCase();
    const cleanLabel = (label && typeof label === 'string' && label.trim()) || cleanName;

    // Check duplicate
    const existing = await prisma.diningTable.findFirst({
      where: { name: cleanName, isActive: true },
    });
    if (existing) {
      return res.status(400).json({ error: `Table with name "${cleanName}" already exists` });
    }

    let finalSort = typeof sortOrder === 'number' ? sortOrder : undefined;
    if (finalSort === undefined) {
      const maxSort = await prisma.diningTable.findFirst({
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      finalSort = (maxSort?.sortOrder ?? 0) + 1;
    }

    const table = await prisma.diningTable.create({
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
    return res.status(500).json({ error: 'Failed to create table', details: err.message });
  }
}

export async function updateTable(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { name, label, capacity, sortOrder, isActive } = req.body;

    const table = await prisma.diningTable.update({
      where: { id },
      data: {
        ...(name && { name: name.trim().toUpperCase() }),
        ...(label && { label: label.trim() }),
        ...(capacity !== undefined && { capacity: Number(capacity) }),
        ...(sortOrder !== undefined && { sortOrder: Number(sortOrder) }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
      },
    });
    tablesCache.invalidate();

    return res.json({ success: true, table });
  } catch (err: any) {
    console.error('Error in updateTable:', err);
    return res.status(500).json({ error: 'Failed to update table', details: err.message });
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
    return res.status(500).json({ error: 'Failed to delete table', details: err.message });
  }
}

