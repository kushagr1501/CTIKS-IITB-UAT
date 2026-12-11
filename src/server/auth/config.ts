import 'server-only';
import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } from '@/config/password-policy';
import { getDatabase } from '@/server/database/client';
import { getEnvironment } from '@/server/env';
import { getRedis, redisPrefix } from '@/server/redis/client';
import { hashPassword, verifyPassword } from './passwords';
import { credentialAdapter } from './credential-adapter';
import { createAuthStorage } from './redis-storage';
import { SESSION_SECONDS } from './policy';
import { canSignIn } from './permissions';
import { TEMPORARY_PASSWORD_EXPIRED } from './temporary-password';

function createAuth() {
  const environment = getEnvironment();
  const database = getDatabase();
  return betterAuth({
    appName: 'CTIKS IIT Bombay',
    logger: { disabled: true },
    baseURL: environment.origin,
    secret: environment.BETTER_AUTH_SECRET,
    trustedOrigins: environment.trustedOrigins,
    database: credentialAdapter(database),
    secondaryStorage: createAuthStorage(getRedis(), redisPrefix()),
    verification: { storeInDatabase: false },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      requireEmailVerification: false,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: MAX_PASSWORD_LENGTH,
      password: { hash: hashPassword, verify: verifyPassword },
    },
    user: {
      additionalFields: {
        role: { type: 'string', defaultValue: 'CORE_FACULTY', input: false },
      },
    },
    account: {
      additionalFields: {
        temporaryPasswordExpiresAt: { type: 'date', input: false, required: false, returned: false },
      },
    },
    session: {
      storeSessionInDatabase: false,
      expiresIn: SESSION_SECONDS,
      disableSessionRefresh: true,
      cookieCache: { enabled: false },
      additionalFields: {
        lastActiveAt: { type: 'date', input: false, required: false, returned: false },
      },
    },
    advanced: {
      useSecureCookies: environment.secureCookies,
      cookiePrefix: 'ctiks',
      defaultCookieAttributes: { httpOnly: true, sameSite: 'strict', path: '/' },
      // Proxy trust is deferred. The API wrapper applies Redis-backed account
      // and global limits without trusting visitor-supplied IP headers.
      ipAddress: { disableIpTracking: true },
    },
    rateLimit: { enabled: false },
    databaseHooks: {
      account: {
        update: {
          // A password the person chose replaces the temporary one in the same database write.
          async before(account) {
            return { data: account.password ? { ...account, temporaryPasswordExpiresAt: null } : account };
          },
        },
      },
      session: {
        create: {
          async before(session, context) {
            const user = await database.user.findUnique({
              where: { id: session.userId },
              include: {
                facultyProfile: { select: { category: true } },
                accounts: { select: { temporaryPasswordExpiresAt: true } },
              },
            });
            if (!user || !canSignIn(user.role, user.facultyProfile?.category)) return false;
            // Changing a password also creates a session, and must still work just after the expiry.
            const expired = user.accounts.some(
              ({ temporaryPasswordExpiresAt: expiry }) => expiry !== null && expiry <= new Date(),
            );
            if (expired && context?.path === '/sign-in/email')
              throw new APIError('FORBIDDEN', { code: TEMPORARY_PASSWORD_EXPIRED });
            return {
              data: {
                ...session,
                expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000),
                lastActiveAt: new Date(),
              },
            };
          },
        },
      },
    },
  });
}

let instance: ReturnType<typeof createAuth> | undefined;
export function getAuth() {
  return (instance ??= createAuth());
}
