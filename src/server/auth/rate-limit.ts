import 'server-only';
import { createHmac } from 'node:crypto';
import { getRedis, redisPrefix, redisOperation } from '@/server/redis/client';
import { getEnvironment } from '@/server/env';
import { HttpError } from '@/server/http/errors';

export function privateRateKey(value: string) {
  return createHmac('sha256', getEnvironment().BETTER_AUTH_SECRET).update(value).digest('hex');
}

/** Email addresses are hashed so Redis never stores who tried to sign in. */
export function loginRateKey(email: string) {
  return `login:${privateRateKey(email.toLowerCase())}`;
}

export async function consumeRateLimit(key: string, maximum: number, windowSeconds: number) {
  const count = await redisOperation('consume rate limit', () =>
    getRedis().eval(
      `
    local count = redis.call('INCR', KEYS[1])
    if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
    return count
  `,
      1,
      `${redisPrefix()}:rate:${key}`,
      windowSeconds,
    ),
  );
  if (Number(count) > maximum)
    throw new HttpError(429, 'Too many attempts. Please wait before trying again.');
}

export async function clearRateLimit(key: string) {
  await redisOperation('clear rate limit', () => getRedis().del(`${redisPrefix()}:rate:${key}`));
}

/** Gives back one attempt. It never creates a counter or extends its window. */
export async function releaseRateLimit(key: string) {
  await redisOperation('release rate limit', () =>
    getRedis().eval(
      `
    local count = tonumber(redis.call('GET', KEYS[1]) or '0')
    if count > 0 then return redis.call('DECR', KEYS[1]) end
    return 0
  `,
      1,
      `${redisPrefix()}:rate:${key}`,
    ),
  );
}
