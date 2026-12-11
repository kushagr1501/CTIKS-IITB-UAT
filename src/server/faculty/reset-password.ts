import 'server-only';
import { getDatabase } from '@/server/database/client';
import { auditData } from '@/server/audit/write';
import { getAuth } from '@/server/auth/config';
import { confirmCurrentPassword } from '@/server/auth/confirm-password';
import { hashPassword } from '@/server/auth/passwords';
import { clearRateLimit, loginRateKey } from '@/server/auth/rate-limit';
import { assertPermission, type Actor } from '@/server/auth/session';
import { createTemporaryPassword } from '@/server/auth/temporary-password';
import { HttpError } from '@/server/http/errors';
import { redisOperation } from '@/server/redis/client';
import { passwordResetSchema, recordIdSchema } from './schema';

/** Replaces a core faculty member's password with a temporary one, returned only this once. */
export async function resetFacultyPassword(actor: Actor, recordId: string, input: unknown) {
  assertPermission(actor, 'faculty.update');
  const id = recordIdSchema.parse(recordId);
  const { currentPassword } = passwordResetSchema.parse(input);
  await confirmCurrentPassword(actor.id, currentPassword);

  const temporary = createTemporaryPassword();
  const password = await hashPassword(temporary.password);
  const user = await getDatabase().$transaction(async (transaction) => {
    const profile = await transaction.facultyProfile.findUnique({
      where: { id },
      select: { name: true, category: true, user: { select: { id: true, email: true, role: true } } },
    });
    if (!profile) throw new HttpError(404, 'Faculty profile not found.');
    if (profile.user?.role !== 'CORE_FACULTY' || profile.category !== 'CORE')
      throw new HttpError(409, 'Only core faculty with a login can have their password reset.');
    await transaction.account.update({
      where: { userId: profile.user.id },
      data: { password, temporaryPasswordExpiresAt: temporary.expiresAt },
    });
    await transaction.auditEvent.create({
      data: auditData({
        actor,
        action: 'FACULTY_PASSWORD_RESET',
        targetId: id,
        targetName: profile.name,
        details: {
          loginEmail: profile.user.email,
          temporaryPasswordExpiresAt: temporary.expiresAt.toISOString(),
        },
      }),
    });
    return profile.user;
  });

  // Sessions end after the commit, so the old password cannot open another one. Any session that
  // survives a Redis failure is still limited to the password page by requireActor.
  const context = await getAuth().$context;
  await redisOperation('revoke faculty sessions', () => context.internalAdapter.deleteUserSessions(user.id));
  // Earlier failed guesses must not block the person from using the new password.
  await clearRateLimit(loginRateKey(user.email));

  return { email: user.email, password: temporary.password, expiresAt: temporary.expiresAt.toISOString() };
}
