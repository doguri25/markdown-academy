export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;

const memoryBuckets = new Map<string, number[]>();

export async function checkRateLimit(key: string, maxRequests = MAX_REQUESTS_PER_WINDOW): Promise<RateLimitResult> {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (upstashUrl && upstashToken) {
    try {
      const windowKey = `rl:pin:${key}:${Math.floor(Date.now() / WINDOW_MS)}`;
      const res = await fetch(`${upstashUrl}/incr/${encodeURIComponent(windowKey)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${upstashToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { result: number };
        if (data.result === 1) {
          await fetch(`${upstashUrl}/expire/${encodeURIComponent(windowKey)}/60`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${upstashToken}` },
          });
        }
        const allowed = data.result <= maxRequests;
        return {
          allowed,
          remaining: Math.max(0, maxRequests - data.result),
          retryAfterSeconds: allowed ? 0 : 60,
        };
      }
    } catch {
      // Fall back cleanly to memory limiter if Redis is unreachable
    }
  }

  const now = Date.now();
  if (memoryBuckets.size > 1000) {
    for (const [bucketKey, timestamps] of memoryBuckets.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < WINDOW_MS);
      if (fresh.length === 0) {
        memoryBuckets.delete(bucketKey);
      } else {
        memoryBuckets.set(bucketKey, fresh);
      }
    }
  }
  const prev = memoryBuckets.get(key) ?? [];
  const valid = prev.filter((ts) => now - ts < WINDOW_MS);

  if (valid.length >= maxRequests) {
    const oldest = valid[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    memoryBuckets.set(key, valid);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  valid.push(now);
  memoryBuckets.set(key, valid);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - valid.length),
    retryAfterSeconds: 0,
  };
}

export function getClientIp(headers: Headers): string {
  const vercelIp = headers.get('x-vercel-forwarded-for');
  if (vercelIp) {
    return vercelIp.split(',')[0]?.trim() || 'unknown';
  }
  const realIp = headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded.split(',').map((p) => p.trim()).filter(Boolean);
    return parts[parts.length - 1] || 'unknown';
  }
  return '127.0.0.1';
}

export function resetMemoryRateLimiterForTests(): void {
  memoryBuckets.clear();
}
