import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole } from '@fizz-and-brew/shared';
import { prisma } from '../db/prisma.js';

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET environment variable is required');
}

const AUTH_CACHE_TTL_MS = 60_000;
const userStatusCache = new Map<string, { isActive: boolean; role: UserRole; expiresAt: number }>();

export function invalidateUserAuthCache(userId: string) {
  userStatusCache.delete(userId);
}

export interface AuthUser {
  userId: string;
  username: string;
  role: UserRole;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function generateToken(user: AuthUser): string {
  return jwt.sign(user, JWT_SECRET!, { expiresIn: '12h' });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET!) as AuthUser;

    const now = Date.now();
    let cached = userStatusCache.get(decoded.userId);
    if (!cached || cached.expiresAt <= now) {
      const dbUser = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { isActive: true, role: true },
      });
      if (!dbUser) {
        userStatusCache.delete(decoded.userId);
        return res.status(401).json({ error: 'Unauthorized: Account not found' });
      }
      cached = {
        isActive: dbUser.isActive,
        role: dbUser.role as UserRole,
        expiresAt: now + AUTH_CACHE_TTL_MS,
      };
      userStatusCache.set(decoded.userId, cached);
    }

    if (!cached.isActive) {
      return res.status(401).json({ error: 'Unauthorized: Account disabled' });
    }

    req.user = { ...decoded, role: cached.role };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
    }
    next();
  };
}

