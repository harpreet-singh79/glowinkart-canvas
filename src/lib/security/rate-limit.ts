type RateLimitOptions = {
  key: string;
  limit: number;
  windowMs: number;
};

type Bucket = {
  count: number;
  resetAt: number;
};

type RateLimitResult = {
  limited: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
};

const buckets = new Map<string, Bucket>();

function normalizeIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

export function enforceRateLimit(request: Request, options: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  const ip = normalizeIp(request);
  const bucketKey = `${options.key}:${ip}`;

  const current = buckets.get(bucketKey);
  const freshBucket: Bucket = { count: 0, resetAt: now + options.windowMs };
  const bucket = !current || now > current.resetAt ? freshBucket : current;

  bucket.count += 1;
  buckets.set(bucketKey, bucket);

  const remaining = Math.max(0, options.limit - bucket.count);
  const limited = bucket.count > options.limit;
  const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

  return {
    limited,
    limit: options.limit,
    remaining,
    resetAt: bucket.resetAt,
    retryAfterSeconds,
  };
}

