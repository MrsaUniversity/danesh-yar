import { Redis } from "@upstash/redis";
import { getRedisCredentials } from "@/core/config/env";

let cachedClient: Redis | null = null;
let cachedKey = "";

export function getRedisClient(): { redis: Redis | null; mode: "redis" | "local-only" } {
  const creds = getRedisCredentials();
  if (!creds) {
    return { redis: null, mode: "local-only" };
  }
  const key = `${creds.url}::${creds.token.slice(0, 6)}`;
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new Redis({ url: creds.url, token: creds.token });
    cachedKey = key;
  }
  return { redis: cachedClient, mode: "redis" };
}
