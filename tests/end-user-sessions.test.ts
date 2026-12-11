import assert from 'node:assert/strict';
import { test } from 'node:test';
import { endUserSessions } from '../scripts/end-user-sessions.mjs';
import { authKeys } from '../src/server/auth/redis-storage';

test('an administrator reset ends only that user\'s sessions, including unlisted ones', async () => {
  const keys = authKeys('test');
  const session = (id: string, userId: string) => JSON.stringify({ session: { id, userId }, user: { id: userId } });
  const values = new Map([
    [`${keys.prefix}token-a`, session('a', 'admin')],
    [`${keys.prefix}token-unlisted`, session('b', 'admin')],
    [`${keys.prefix}token-c`, session('c', 'faculty')],
    [`${keys.prefix}active-sessions-admin`, JSON.stringify([{ token: 'token-a' }])],
    [`${keys.prefix}active-sessions-faculty`, JSON.stringify([{ token: 'token-c' }])],
    [`${keys.prefix}damaged`, 'not json'],
  ]);
  const removed: string[] = [];
  const redis = {
    scan: async () => ['0', [...values.keys()]],
    get: async (key: string) => values.get(key) ?? null,
    del: async (key: string) => Number(values.delete(key)),
    hdel: async (key: string, id: string) => removed.push(`${key}:${id}`),
    zrem: async (key: string, id: string) => removed.push(`${key}:${id}`),
  };
  assert.equal(await endUserSessions(redis, 'test', 'admin'), 2);
  assert.deepEqual(
    [...values.keys()],
    [`${keys.prefix}token-c`, `${keys.prefix}active-sessions-faculty`, `${keys.prefix}damaged`],
  );
  assert.deepEqual(removed, [
    `${keys.history}:a`, `${keys.deadlines}:a`, `${keys.history}:b`, `${keys.deadlines}:b`,
  ]);
});
