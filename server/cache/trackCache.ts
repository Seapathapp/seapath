interface CacheEntry<T> {
  data: T;
  expiry: number;
}

const cache = new Map<string, CacheEntry<any>>();

const MAX_ENTRIES = 1000;

export const TTL = {
  VESSEL_LAST_POSITION: 10 * 60 * 1000,
  DAILY_TRACK_QUERIES: 60 * 60 * 1000,
  ANALYSIS_RESULTS: 6 * 60 * 60 * 1000,
};

export function getCached<T>(key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiry) {
    cache.delete(key);
    return undefined;
  }
  return entry.data as T;
}

export function setCached<T>(key: string, value: T, ttlMs: number): void {
  if (cache.size >= MAX_ENTRIES) {
    evictExpired();
    if (cache.size >= MAX_ENTRIES) {
      evictOldest();
    }
  }
  cache.set(key, { data: value, expiry: Date.now() + ttlMs });
}

export function invalidate(key: string): void {
  cache.delete(key);
}

export function invalidatePattern(pattern: string): void {
  const keys = Array.from(cache.keys());
  for (const key of keys) {
    if (key.includes(pattern)) {
      cache.delete(key);
    }
  }
}

export function clearAll(): void {
  cache.clear();
}

export function cacheSize(): number {
  return cache.size;
}

function evictExpired(): void {
  const now = Date.now();
  const entries = Array.from(cache.entries());
  for (const [key, entry] of entries) {
    if (now > entry.expiry) {
      cache.delete(key);
    }
  }
}

function evictOldest(): void {
  const entries = Array.from(cache.entries());
  entries.sort((a, b) => a[1].expiry - b[1].expiry);
  const toRemove = Math.max(1, Math.floor(entries.length * 0.2));
  for (let i = 0; i < toRemove; i++) {
    cache.delete(entries[i][0]);
  }
}
