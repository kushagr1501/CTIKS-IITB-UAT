import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '../../src/generated/prisma/client';
import { hashPassword } from '../../src/server/auth/passwords';
import { checkPasswordResetUi } from './browser-ui';
import { BrowserSession, expectStatus } from './http-session';

export async function checkFacultyPasswordReset(
  database: PrismaClient,
  admin: BrowserSession,
  adminPassword: string,
) {
  const { origin } = admin;
  const userId = randomUUID();
  const email = `reset-${userId.slice(0, 8)}@ctiks.local`;
  const forgottenPassword = 'forgotten-password';
  const profileFields = { category: 'CORE', department: 'CTIKS', interests: '' } as const;
  const user = await database.user.create({
    data: {
      id: userId,
      name: 'Reset Faculty',
      email,
      role: 'CORE_FACULTY',
      accounts: { create: { id: randomUUID(), password: await hashPassword(forgottenPassword) } },
      facultyProfile: { create: { ...profileFields, slug: 'reset-faculty', name: 'Reset Faculty' } },
    },
    include: { facultyProfile: true },
  });
  const profileId = user.facultyProfile!.id;
  const noLogin = await database.facultyProfile.create({
    data: { ...profileFields, slug: 'reset-no-login', name: 'No Login Faculty' },
  });

  const account = () => database.account.findUniqueOrThrow({ where: { userId } });
  const path = (id: string) => `/api/admin/faculty/${id}/password-reset`;
  const reset = (session: BrowserSession, body: unknown, id = profileId, csrf = true) =>
    session.request(path(id), { method: 'POST', body, csrf });
  const signIn = (session: BrowserSession, password: string) =>
    session.request('/api/auth/sign-in/email', { method: 'POST', body: { email, password } });
  const changePassword = (session: BrowserSession, currentPassword: string, newPassword: string) =>
    session.request('/api/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });
  async function createTemporary() {
    const response = await expectStatus(
      await reset(admin, { currentPassword: adminPassword }),
      200,
      'administrator creates a temporary password',
    );
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const { credentials } = await response.json();
    assert.equal(credentials.email, email);
    return credentials.password as string;
  }

  try {
    const oldSession = new BrowserSession(origin);
    await expectStatus(await signIn(oldSession, forgottenPassword), 200, 'faculty signs in before the reset');

    // Nothing changes unless an administrator confirms with their own password.
    const before = await account();
    const valid = { currentPassword: adminPassword };
    await expectStatus(
      await reset(new BrowserSession(origin), valid),
      401,
      'anonymous password reset denied',
    );
    await expectStatus(await reset(oldSession, valid), 403, 'faculty cannot reset passwords');
    await expectStatus(await reset(admin, valid, profileId, false), 403, 'password reset requires CSRF');
    await expectStatus(await reset(admin, {}), 400, 'password reset requires the administrator password');
    await expectStatus(
      await reset(admin, { currentPassword: 'not-the-admin-password' }),
      400,
      'wrong administrator password rejected',
    );
    await expectStatus(await reset(admin, valid, randomUUID()), 404, 'unknown profile cannot be reset');
    await expectStatus(await reset(admin, valid, noLogin.id), 409, 'profile without a login cannot be reset');
    assert.deepEqual(await account(), before);

    // Someone who forgot the password has usually used up their sign-in attempts.
    const guesses = new BrowserSession(origin);
    for (let attempt = 0; attempt < 9; attempt++) await signIn(guesses, 'wrong-guess');
    await signIn(guesses, 'wrong-guess');
    await expectStatus(await signIn(guesses, forgottenPassword), 429, 'repeated guesses lock the sign-in');

    const temporary = await createTemporary();
    await expectStatus(await oldSession.request('/api/faculty/profile'), 401, 'reset ends existing sessions');
    await expectStatus(
      await signIn(new BrowserSession(origin), forgottenPassword),
      401,
      'old password stops working',
    );
    const faculty = new BrowserSession(origin);
    await expectStatus(
      await signIn(faculty, temporary),
      200,
      'temporary password works despite earlier guesses',
    );

    // Until it is replaced, the temporary password opens only the password page.
    await expectStatus(
      await faculty.request('/api/faculty/profile'),
      403,
      'temporary password cannot read the profile',
    );
    await expectStatus(
      await faculty.request('/api/faculty/profile/media', { method: 'DELETE', body: { urls: [] } }),
      403,
      'temporary password cannot manage files',
    );
    await expectStatus(
      await faculty.request('/api/account/email', {
        method: 'POST',
        body: { newEmail: 'other@ctiks.local', currentPassword: temporary },
      }),
      403,
      'temporary password cannot change the login email',
    );
    const profilePage = await faculty.request('/faculty');
    if (profilePage.status === 307) assert.equal(profilePage.headers.get('location'), '/faculty/security');
    else assert.ok((await profilePage.text()).includes('NEXT_REDIRECT;replace;/faculty/security'));

    const chosen = 'chosen-by-faculty';
    await expectStatus(
      await changePassword(faculty, 'not-temporary', chosen),
      400,
      'wrong temporary password rejected',
    );
    assert.ok((await account()).temporaryPasswordExpiresAt, 'a failed change keeps the restriction');
    await expectStatus(
      await changePassword(faculty, temporary, chosen),
      200,
      'faculty replaces the temporary password',
    );
    assert.equal((await account()).temporaryPasswordExpiresAt, null);
    await expectStatus(await faculty.request('/api/faculty/profile'), 200, 'full access returns');
    const accountLink = async (session: BrowserSession) =>
      (await (await session.request('/api/account/session')).json()).account;
    assert.deepEqual(await accountLink(faculty), { label: 'My profile', href: '/faculty' });
    assert.deepEqual(await accountLink(admin), { label: 'Admin dashboard', href: '/admin' });
    assert.equal(await accountLink(oldSession), null, 'an ended session gets the Log In link');
    assert.equal(await accountLink(new BrowserSession(origin)), null);
    console.log('PASS footer account link matches who is signed in');
    await expectStatus(
      await signIn(new BrowserSession(origin), temporary),
      401,
      'replaced temporary password is dead',
    );

    // An expired temporary password cannot sign in, but a session opened in time can still finish.
    const second = await createTemporary();
    const lateSession = new BrowserSession(origin);
    await expectStatus(await signIn(lateSession, second), 200, 'second temporary password works');
    await database.account.update({
      where: { userId },
      data: { temporaryPasswordExpiresAt: new Date(Date.now() - 1000) },
    });
    const expired = await expectStatus(
      await signIn(new BrowserSession(origin), second),
      403,
      'expired temporary password denied',
    );
    assert.match((await expired.json()).error, /temporary password has expired/);
    const wrong = await expectStatus(
      await signIn(new BrowserSession(origin), 'wrong-guess'),
      401,
      'wrong password stays generic',
    );
    assert.equal((await wrong.json()).error, 'The email or password could not be verified.');
    await expectStatus(
      await changePassword(lateSession, second, 'chosen-after-expiry'),
      200,
      'open session can replace a just-expired temporary password',
    );

    const audits = await database.auditEvent.findMany({ where: { action: 'FACULTY_PASSWORD_RESET' } });
    assert.equal(audits.length, 2);
    for (const entry of audits) {
      assert.equal(entry.targetId, profileId);
      const text = JSON.stringify(entry);
      for (const secret of [temporary, second, adminPassword, '$argon2'])
        assert.equal(text.includes(secret), false);
    }
    console.log('PASS password resets are audited without any password');

    await checkPasswordResetUi(admin, origin, { name: 'Reset Faculty', email, adminPassword });

    let limited = false;
    for (let attempt = 0; attempt < 11 && !limited; attempt++)
      limited = (await reset(admin, { currentPassword: 'not-the-admin-password' })).status === 429;
    assert.ok(limited, 'guessing the administrator password is limited');
    await expectStatus(await reset(admin, valid), 429, 'limit also applies to the right password');
  } finally {
    await database.facultyProfile.deleteMany({ where: { id: { in: [profileId, noLogin.id] } } });
  }
}
