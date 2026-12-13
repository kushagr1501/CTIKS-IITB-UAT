import 'server-only';
import { getDatabase } from '@/server/database/client';
import { HttpError } from '@/server/http/errors';
import { getAuth } from './config';
import { getRedis, redisPrefix, redisOperation } from '@/server/redis/client';
import { touchSession } from './redis-storage';
import { canSignIn, hasPermission, type Permission } from './permissions';

export type Actor = {
  id: string;
  email: string;
  name: string;
  role: string;
  sessionId: string;
  /** True until the person replaces a temporary password set by an administrator. */
  mustChangePassword: boolean;
};

export function assertPermission(actor: Actor, permission: Permission) {
  if (!hasPermission(actor.role, permission))
    throw new HttpError(403, 'You do not have permission for this operation.');
}

/**
 * The signed-in person's role, or null. For display only: it never extends the session
 * (unlike requireActor), so browsing public pages does not keep someone signed in.
 */
export async function readSignedInRole(requestHeaders: Headers): Promise<string | null> {
  const result = await getAuth().api.getSession({ headers: requestHeaders });
  if (!result) return null;
  const user = await getDatabase().user.findUnique({
    where: { id: result.session.userId },
    select: { role: true, facultyProfile: { select: { category: true } } },
  });
  return user && canSignIn(user.role, user.facultyProfile?.category) ? user.role : null;
}

export async function requireActor(requestHeaders: Headers, permission?: Permission): Promise<Actor> {
  const result = await getAuth().api.getSession({ headers: requestHeaders });
  if (!result) throw new HttpError(401, 'Please log in to continue.');
  const database = getDatabase();
  // Redis contains a login snapshot; permissions always use the current Neon user.
  const user = await database.user.findUnique({
    where: { id: result.session.userId },
    include: {
      facultyProfile: { select: { category: true } },
      accounts: { select: { temporaryPasswordExpiresAt: true } },
    },
  });
  if (!user) throw new HttpError(401, 'Please log in to continue.');
  const actor: Actor = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    sessionId: result.session.id,
    mustChangePassword: user.accounts.some((account) => account.temporaryPasswordExpiresAt !== null),
  };
  if (permission) assertPermission(actor, permission);
  if (!canSignIn(user.role, user.facultyProfile?.category))
    throw new HttpError(401, 'This account no longer has access. Please contact the administrator.');
  // Callers without a permission are the password and sign-out routes, and pages that redirect.
  if (permission && actor.mustChangePassword)
    throw new HttpError(403, 'Choose a new password on the Account security page before continuing.');
  const valid = await redisOperation('touch session', () =>
    touchSession(getRedis(), redisPrefix(), result.session.token, result.session.expiresAt),
  );
  if (!valid) throw new HttpError(401, 'Your session has ended. Please log in again.');
  return actor;
}
