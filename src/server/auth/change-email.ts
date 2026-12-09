import 'server-only';
import { auditData } from '@/server/audit/write';
import { getDatabase } from '@/server/database/client';
import { HttpError } from '@/server/http/errors';
import { redisOperation } from '@/server/redis/client';
import { getAuth } from './config';
import { verifyPassword } from './passwords';
import { consumeRateLimit, privateRateKey } from './rate-limit';
import { requireActor } from './session';

type ChangeEmailInput = { newEmail: string; currentPassword: string };

/**
 * Changes the signed-in user's own login email. The password and the current
 * session are kept; every other session for the account is signed out.
 */
export async function changeLoginEmail(requestHeaders: Headers, { newEmail, currentPassword }: ChangeEmailInput) {
  const actor = await requireActor(requestHeaders);
  // The current password is checked here, so limit guesses per account.
  await consumeRateLimit(`change-email:${privateRateKey(actor.id)}`, 10, 15 * 60);

  const database = getDatabase();
  const account = await database.account.findUnique({
    where: { userId: actor.id },
    select: { password: true },
  });
  if (!account?.password || !(await verifyPassword({ hash: account.password, password: currentPassword })))
    throw new HttpError(400, 'Your current password is incorrect.');

  const previousEmail = actor.email;
  if (newEmail === previousEmail.toLowerCase()) throw new HttpError(400, 'That is already your login email.');
  const taken = await database.user.findFirst({
    where: { email: { equals: newEmail, mode: 'insensitive' }, NOT: { id: actor.id } },
    select: { id: true },
  });
  // A concurrent change that slips past this check still fails on the unique index (409).
  if (taken) throw new HttpError(409, 'That email is already used by another account.');

  const user = await database.$transaction(async (transaction) => {
    const updated = await transaction.user.update({ where: { id: actor.id }, data: { email: newEmail } });
    await transaction.auditEvent.create({
      data: auditData({
        actor,
        action: 'LOGIN_EMAIL_CHANGED',
        targetId: actor.id,
        targetName: actor.name,
        before: { loginEmail: previousEmail },
        after: { loginEmail: newEmail },
      }),
    });
    return updated;
  });

  const auth = getAuth();
  const [context, current] = await Promise.all([auth.$context, auth.api.getSession({ headers: requestHeaders })]);
  await redisOperation('update account sessions', async () => {
    const sessions = await context.internalAdapter.listSessions(actor.id);
    const others = sessions.map((session) => session.token).filter((token) => token !== current?.session.token);
    if (others.length) await context.internalAdapter.deleteSessions(others);
    // Keep the cached login snapshot of the remaining session in step with the new email.
    if (current)
      await context.internalAdapter.refreshUserSessions({
        ...current.user,
        email: user.email,
        updatedAt: user.updatedAt,
      });
  });

  return { email: user.email };
}
