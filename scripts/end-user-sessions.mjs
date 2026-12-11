// Session keys match src/server/auth/redis-storage.ts (authKeys).
/**
 * Signs a user out everywhere. Scans the stored sessions instead of trusting
 * Better Auth's per-user list, so a session missing from that list still ends.
 */
export async function endUserSessions(redis, namespace, userId) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(namespace)) throw new Error('Invalid Redis namespace.');
  const prefix = `${namespace}:auth:`;
  let ended = 0;
  let cursor = '0';
  do {
    const [next, keys] = await redis.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 200);
    cursor = next;
    for (const key of keys) {
      let session;
      try {
        session = JSON.parse((await redis.get(key)) ?? 'null')?.session;
      } catch {
        continue;
      }
      if (!session || session.userId !== userId) continue;
      ended += await redis.del(key);
      // Drop its expiry record too, or the audit log would later report a timeout.
      await redis.hdel(`${namespace}:session-history`, session.id);
      await redis.zrem(`${namespace}:session-deadlines`, session.id);
    }
  } while (cursor !== '0');
  await redis.del(`${prefix}active-sessions-${userId}`);
  return ended;
}
