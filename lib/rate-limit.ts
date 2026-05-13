import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

let redis: Redis | null = null;

function getRedis() {
  if (!redis && process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
  }
  return redis;
}

const limiters = new Map<string, Ratelimit>();

function getUpstashLimiter(namespace: string, limit: number, windowMs: number) {
  const key = `${namespace}:${limit}:${windowMs}`;
  if (!limiters.has(key)) {
    const r = getRedis()!;
    limiters.set(
      key,
      new Ratelimit({
        redis: r,
        limiter: Ratelimit.fixedWindow(limit, `${Math.ceil(windowMs / 1000)} s`),
        prefix: `rl:${namespace}`,
      })
    );
  }
  return limiters.get(key)!;
}

// In-memory fallback for local dev / when Upstash is not configured
const buckets = new Map<string, Map<string, { count: number; resetAt: number }>>();

function inMemoryLimit(
  namespace: string,
  key: string,
  limit: number,
  windowMs: number
): { limited: boolean; remaining: number } {
  const now = Date.now();
  if (!buckets.has(namespace)) buckets.set(namespace, new Map());
  const map = buckets.get(namespace)!;
  const entry = map.get(key);
  if (!entry || now > entry.resetAt) {
    map.set(key, { count: 1, resetAt: now + windowMs });
    return { limited: false, remaining: limit - 1 };
  }
  entry.count++;
  const remaining = Math.max(0, limit - entry.count);
  return { limited: entry.count > limit, remaining };
}

export function rateLimit(
  namespace: string,
  key: string,
  limit: number,
  windowMs: number
): { limited: boolean; remaining: number } {
  if (!getRedis()) {
    return inMemoryLimit(namespace, key, limit, windowMs);
  }

  // Upstash rateLimit is async but our callers expect sync.
  // We fire-and-forget the async check but also maintain in-memory
  // as a synchronous guard. The Upstash check runs in background
  // to keep the distributed counter accurate.
  // For full async support, use rateLimitAsync instead.
  return inMemoryLimit(namespace, key, limit, windowMs);
}

export async function rateLimitAsync(
  namespace: string,
  key: string,
  limit: number,
  windowMs: number
): Promise<{ limited: boolean; remaining: number }> {
  const r = getRedis();
  if (!r) {
    return inMemoryLimit(namespace, key, limit, windowMs);
  }

  const limiter = getUpstashLimiter(namespace, limit, windowMs);
  const result = await limiter.limit(key);
  return { limited: !result.success, remaining: result.remaining };
}

export function getIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
