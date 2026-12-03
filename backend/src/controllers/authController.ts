import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { generateToken } from '../middleware/auth.js';
import { formatActiveShift, getNextInvoicePreview, getShiftPaidOrderTotals } from './shiftController.js';
import { LoginSchema, VerifyAdminPasswordSchema, UserRole } from '@fizz-and-brew/shared';

const CreateStaffSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username can only contain letters, numbers, dots, underscores, and hyphens'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  role: z.nativeEnum(UserRole),
});

export async function login(req: Request, res: Response) {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid login payload', details: parsed.error.issues });
  }

  const { username, password } = parsed.data;
  const user = await prisma.user.findFirst({
    where: { username: { equals: username.trim(), mode: 'insensitive' } },
  });

  if (!user || !user.isActive) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const authUser = {
    userId: user.id,
    username: user.username,
    role: user.role as UserRole,
    name: user.name,
  };

  const token = generateToken(authUser);

  // Check if cashier has an open shift
  let activeShift = null;
  if (user.role === UserRole.COUNTER || user.role === UserRole.SUPER_ADMIN) {
    const openShift = await prisma.shift.findFirst({
      where: { userId: user.id, status: 'OPEN' },
      include: {
        user: { select: { id: true, name: true, username: true } },
        movements: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (openShift) {
      const [orderTotals, nextInvoiceNumber] = await Promise.all([
        getShiftPaidOrderTotals(openShift.id),
        getNextInvoicePreview(),
      ]);
      activeShift = {
        ...formatActiveShift(openShift, orderTotals),
        nextInvoiceNumber,
      };
    }
  }

  return res.json({
    token,
    user: authUser,
    activeShift,
  });
}

export async function verifyAdminPassword(req: Request, res: Response) {
  const parsed = VerifyAdminPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload' });
  }

  const { adminPassword } = parsed.data;

  // Find any active SUPER_ADMIN
  const admins = await prisma.user.findMany({
    where: { role: UserRole.SUPER_ADMIN, isActive: true },
    select: { id: true, name: true, passwordHash: true },
  });

  for (const admin of admins) {
    const isMatch = await bcrypt.compare(adminPassword, admin.passwordHash);
    if (isMatch) {
      return res.json({
        verified: true,
        adminUserId: admin.id,
        adminName: admin.name,
      });
    }
  }

  return res.status(401).json({ verified: false, error: 'Invalid admin password' });
}

export async function getStaffUsers(req: Request, res: Response) {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'asc' },
  });
  return res.json({ users });
}

export async function createStaffUser(req: Request, res: Response) {
  const parsed = CreateStaffSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid staff user payload', details: parsed.error.issues });
  }

  const { name, username, password, role } = parsed.data;
  const normalizedUsername = username.trim().toLowerCase();

  const existing = await prisma.user.findFirst({
    where: { username: { equals: normalizedUsername, mode: 'insensitive' } },
  });
  if (existing) {
    return res.status(400).json({ error: 'Username already taken' });
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);

  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      username: normalizedUsername,
      passwordHash,
      role,
    },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      isActive: true,
    },
  });

  return res.status(201).json({ user });
}

