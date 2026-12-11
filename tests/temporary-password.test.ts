import assert from 'node:assert/strict';
import { test } from 'node:test';
import { presentAuditEvent } from '../src/features/admin/audit-presentation';
import { createTemporaryPassword } from '../src/server/auth/temporary-password';
import { passwordResetSchema } from '../src/server/faculty/schema';

test('temporary passwords are readable, different each time, and last 24 hours', () => {
  const now = new Date('2026-12-11T00:00:00Z');
  const created = Array.from({ length: 500 }, () => createTemporaryPassword(now));
  for (const { password, expiresAt } of created) {
    assert.match(password, /^[a-hjkmnp-z2-9]{4}(?:-[a-hjkmnp-z2-9]{4}){2}$/);
    assert.equal(expiresAt.toISOString(), '2026-12-12T00:00:00.000Z');
  }
  assert.equal(new Set(created.map(({ password }) => password)).size, created.length);
});

test('a password reset accepts only the administrator password', () => {
  assert.equal(passwordResetSchema.safeParse({ currentPassword: 'secret' }).success, true);
  for (const input of [
    {},
    { currentPassword: '' },
    { currentPassword: 'x'.repeat(129) },
    { currentPassword: ['secret'] },
    { currentPassword: 'secret', newPassword: 'chosen-by-caller' },
  ])
    assert.equal(passwordResetSchema.safeParse(input).success, false);
});

test('the audit log explains a password reset in plain words', () => {
  const event = presentAuditEvent({
    action: 'FACULTY_PASSWORD_RESET',
    before: null,
    after: null,
    details: { loginEmail: 'prof@ctiks.local', temporaryPasswordExpiresAt: '2026-12-12T00:00:00.000Z' },
  });
  assert.equal(event.message, 'Temporary password created for this core faculty member.');
  assert.deepEqual(
    event.info.map((item) => item.label),
    ['Login email', 'Temporary password expires (IST)'],
  );
  assert.match(event.info[1].value, /12 Dec 2026/);
});
