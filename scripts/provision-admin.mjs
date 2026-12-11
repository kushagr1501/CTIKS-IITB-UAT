import { randomUUID } from 'node:crypto';
import pg from 'pg';
import argon2 from 'argon2';
import { Redis } from 'ioredis';
import { endUserSessions } from './end-user-sessions.mjs';


const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_INITIAL_PASSWORD;
const databaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 6 || !databaseUrl) {
  console.error(
    'Pass ADMIN_EMAIL and ADMIN_INITIAL_PASSWORD (at least 6 characters) with this command, for example:\n' +
      "  ADMIN_EMAIL=ADMIN_LOGIN_EMAIL ADMIN_INITIAL_PASSWORD='NEW_PASSWORD' npm run admin:provision\n" +
      'Use the email the admin currently signs in with (admin@ctiks.local unless it was changed).\n' +
      'Run it in the app container, which already has the database address. Do not save the password in env.prod.',
  );
  process.exit(1);
}

async function signOutEverywhere(userId) {
  if (!process.env.REDIS_URL) throw new Error('REDIS_URL is not set.');
  const redis = new Redis(process.env.REDIS_URL, {
    connectTimeout: 3000,
    commandTimeout: 5000,
    maxRetriesPerRequest: 1,
  });
  redis.on('error', () => {});
  try {
    return await endUserSessions(redis, process.env.REDIS_NAMESPACE || 'ctiks', userId);
  } finally {
    redis.disconnect();
  }
}

const pool = new pg.Pool({ connectionString: databaseUrl, max: 1 });
try {
  const existingAdmins = await pool.query('SELECT id, email FROM users WHERE role = $1', ['ADMIN']);
  if (existingAdmins.rows.some((admin) => admin.email.toLowerCase() !== email)) {
    throw new Error('An administrator with a different email already exists. Resolve that account before provisioning.');
  }

  const existingUser = await pool.query('SELECT id, role FROM users WHERE lower(email) = $1', [email]);
  if (existingUser.rows.length && existingUser.rows[0].role !== 'ADMIN') {
    throw new Error('The configured email belongs to a non-admin account.');
  }

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
  const client = await pool.connect();
  let userId = existingUser.rows[0]?.id;
  try {
    await client.query('BEGIN');
    if (!userId) {
      userId = randomUUID();
      await client.query(
        'INSERT INTO users (id, name, email, role, "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, NOW(), NOW())',
        [userId, 'CTIKS Administrator', email, 'ADMIN'],
      );
    }
    const credential = await client.query('SELECT id FROM accounts WHERE "userId" = $1', [userId]);
    if (credential.rows.length) {
      await client.query('UPDATE accounts SET password = $1, "updatedAt" = NOW() WHERE "userId" = $2', [passwordHash, userId]);
    } else {
      await client.query(
        'INSERT INTO accounts (id, "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, $3, NOW(), NOW())',
        [randomUUID(), userId, passwordHash],
      );
    }
    await client.query(
      'INSERT INTO audit_events (id, "actorId", "actorEmail", "actorName", action, "createdAt") VALUES ($1, $2, $3, $4, $5, NOW())',
      [randomUUID(), userId, email, 'CTIKS Administrator', 'ADMIN_PASSWORD_PROVISIONED'],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  console.log(`Administrator credential provisioned for ${email}. Sign in with the new password, then change it on the Account security page.`);
  try {
    const ended = await signOutEverywhere(userId);
    console.log(`Signed out ${ended} existing administrator session${ended === 1 ? '' : 's'}.`);
  } catch {
    console.error(
      'WARNING: The password was changed, but existing sessions could not be signed out because Redis did not respond. ' +
        'Check Redis and run this command again, or sign in and change the password on the Account security page.',
    );
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error && /^(An administrator|The configured email)/.test(error.message)
    ? error.message : 'Administrator provisioning failed. Check the database, migrations, and account state.');
  process.exitCode = 1;
} finally {
  await pool.end();
}
