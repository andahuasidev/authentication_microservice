import Redis from 'ioredis';
import { config } from './index';

export const redis = new Redis(config.redis.url, {
  lazyConnect: true,
  maxRetriesPerRequest: 3,
});

redis.on('error', (err) => {
  console.error('[Redis] Connection error:', err.message);
});

redis.on('connect', () => {
  console.log('[Redis] Connected');
});

// ─── Key helpers ─────────────────────────────────────────────────────────────

/** Store a refresh token hash with TTL (seconds). */
export async function setRefreshToken(hash: string, subject: string, ttl: number): Promise<void> {
  await redis.set(`rt:${hash}`, subject, 'EX', ttl);
}

/** Retrieve the subject bound to a refresh token hash. */
export async function getRefreshToken(hash: string): Promise<string | null> {
  return redis.get(`rt:${hash}`);
}

/** Delete a refresh token hash (logout / rotation). */
export async function deleteRefreshToken(hash: string): Promise<void> {
  await redis.del(`rt:${hash}`);
}

/** Blacklist an access token JTI until it would naturally expire. */
export async function blacklistJti(jti: string, ttl: number): Promise<void> {
  await redis.set(`bl:${jti}`, '1', 'EX', ttl);
}

/** Check whether a JTI is blacklisted. */
export async function isJtiBlacklisted(jti: string): Promise<boolean> {
  const val = await redis.get(`bl:${jti}`);
  return val === '1';
}
