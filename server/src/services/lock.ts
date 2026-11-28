import { randomUUID } from "node:crypto";
import type { Redis } from "ioredis";

// Delete the lock only if we still own it.
const RELEASE = `if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end`;

/** Returns a release function, or null if someone else holds the lock. */
export async function acquireLock(redis: Redis, key: string, ttlMs = 10_000): Promise<(() => Promise<void>) | null> {
  const owner = randomUUID();
  const ok = await redis.set(key, owner, "PX", ttlMs, "NX");
  if (ok !== "OK") return null;
  return async () => {
    await redis.eval(RELEASE, 1, key, owner);
  };
}
