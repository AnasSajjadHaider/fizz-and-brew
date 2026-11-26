let cachedAnalytics: { data: any; timestamp: number } | null = null;
const CACHE_TTL_MS = 8000;

export function getCachedAnalytics() {
  if (cachedAnalytics && Date.now() - cachedAnalytics.timestamp < CACHE_TTL_MS) {
    return cachedAnalytics.data;
  }
  return null;
}

export function setCachedAnalytics(data: any) {
  cachedAnalytics = { data, timestamp: Date.now() };
}

export function invalidateAnalyticsCache() {
  cachedAnalytics = null;
}

