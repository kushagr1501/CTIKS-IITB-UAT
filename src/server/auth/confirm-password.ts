import 'server-only';
import { getDatabase } from '@/server/database/client';
import { HttpError } from '@/server/http/errors';
import { verifyPassword } from './passwords';
import { consumeRateLimit, privateRateKey, releaseRateLimit } from './rate-limit';

/**
 * Confirms that the person using this session knows its password. Wrong guesses
 * share one limit per account across every action that asks for the password.
 */
export async function confirmCurrentPassword(userId: string, password: string) {
  const limit = `confirm-password:${privateRateKey(userId)}`;
  await consumeRateLimit(limit, 10, 15 * 60);
  const account = await getDatabase().account.findUnique({ where: { userId }, select: { password: true } });
  if (!account?.password || !(await verifyPassword({ hash: account.password, password })))
    throw new HttpError(400, 'Your current password is incorrect.');
  await releaseRateLimit(limit);
}
