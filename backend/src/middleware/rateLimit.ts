import { Request, Response, NextFunction } from 'express';

interface RateLimitEntry {
  timestamps: number[];
}

interface RateLimitOptions {
  windowMs: number;
  maxAttempts: number;
  message?: string;
}

export function createRateLimiter(options: RateLimitOptions) {
  const { windowMs, maxAttempts, message = 'Too many attempts. Please try again later.' } = options;
  const store = new Map<string, RateLimitEntry>();

  // Periodically prune expired entries to prevent unbounded memory growth
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, entry] of store.entries()) {
      entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);
      if (entry.timestamps.length === 0) {
        store.delete(key);
      }
    }
  }, windowMs);
  cleanupTimer.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;

    const entry = store.get(ip) || { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

    if (entry.timestamps.length >= maxAttempts) {
      const oldest = entry.timestamps[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({ error: message });
    }

    entry.timestamps.push(now);
    store.set(ip, entry);
    next();
  };
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 10,
  message: 'Too many authentication attempts. Please try again later.',
});

export const publicOrderRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 30,
  message: 'Too many online orders placed. Please try again later.',
});

export const publicTrackingRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 120,
  message: 'Too many order tracking requests. Please try again later.',
});

