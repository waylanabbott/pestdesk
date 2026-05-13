const buckets = new Map<string, Map<string, { count: number; resetAt: number }>>();

export function rateLimit(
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

export function getIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
