import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

type Result = { ok: boolean; retryAfterSec: number };
const hasRedis = !!process.env.UPSTASH_REDIS_REST_URL && !!process.env.UPSTASH_REDIS_REST_TOKEN;
const limiters = new Map<string, Ratelimit>();
let warned = false;
const mem = new Map<string, { n: number; reset: number }>();

/** Fixed policies, e.g. rateLimit("login", key, 5, 60) = 5 attempts / 60s per key. */
export async function rateLimit(name: string, key: string, max: number, windowSec: number): Promise<Result> {
  if (hasRedis) {
    const id = `${name}:${max}:${windowSec}`;
    let l = limiters.get(id);
    if (!l) {
      l = new Ratelimit({ redis: Redis.fromEnv(), limiter: Ratelimit.slidingWindow(max, `${windowSec} s`), prefix: `eims:${name}` });
      limiters.set(id, l);
    }
    const r = await l.limit(key);
    return { ok: r.success, retryAfterSec: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
  }
  // MVP fallback: per-instance memory. NOT a real control on serverless. Configure Upstash before real launch.
  if (process.env.NODE_ENV === "production" && !warned) { warned = true; console.warn("[eims] Upstash Redis not configured: using weak in-memory rate limiting"); }
  const now = Date.now(), k = `${name}:${key}`, e = mem.get(k);
  if (!e || e.reset < now) { mem.set(k, { n: 1, reset: now + windowSec * 1000 }); return { ok: true, retryAfterSec: 0 }; }
  e.n++;
  return { ok: e.n <= max, retryAfterSec: Math.ceil((e.reset - now) / 1000) };
}
