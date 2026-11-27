interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

class MemoryTtlCache<T> {
  private entry: CacheEntry<T> | null = null;

  constructor(private readonly ttlMs: number) { }

  get(): T | null {
    if (this.entry && this.entry.expiresAt > Date.now()) {
      return this.entry.data;
    }
    this.entry = null;
    return null;
  }

  set(data: T): T {
    this.entry = { data, expiresAt: Date.now() + this.ttlMs };
    return data;
  }

  invalidate(): void {
    this.entry = null;
  }
}

const analyticsSummaryCache = new Map<string, { data: any; expiresAt: number }>();
const ANALYTICS_TTL_MS = 60_000;
export const menuCache = new MemoryTtlCache<any[]>(30_000);
export const tablesCache = new MemoryTtlCache<any[]>(60_000);
export const promotionsAllCache = new MemoryTtlCache<any[]>(30_000);
export const promotionsActiveCache = new MemoryTtlCache<any[]>(30_000);
export const taxConfigCache = new MemoryTtlCache<any>(15_000);
export const loyaltyConfigCache = new MemoryTtlCache<any>(15_000);

export function invalidatePromotionsCache(): void {
  promotionsAllCache.invalidate();
  promotionsActiveCache.invalidate();
}

export function getCachedAnalytics(period = 'today') {
  const entry = analyticsSummaryCache.get(period);
  if (entry && entry.expiresAt > Date.now()) {
    return entry.data;
  }
  analyticsSummaryCache.delete(period);
  return null;
}

export function setCachedAnalytics(data: any, period = 'today') {
  analyticsSummaryCache.set(period, {
    data,
    expiresAt: Date.now() + ANALYTICS_TTL_MS,
  });
}

export function invalidateAnalyticsCache() {
  analyticsSummaryCache.clear();
}
