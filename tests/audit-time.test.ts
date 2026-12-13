import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auditEventTime } from '../src/features/admin/audit-presentation';

const noticedLater = '2026-12-11T05:28:27.414Z';

test('an expired session shows when access ended, not when it was noticed', () => {
  const details = { expiredAt: '2026-12-09T15:01:40.026Z', detectedAt: noticedLater };
  assert.equal(
    auditEventTime({ action: 'SESSION_EXPIRED', createdAt: noticedLater, details }),
    '2026-12-09T15:01:40.026Z',
  );
});

test('other entries, and expiries without a usable end time, keep their own time', () => {
  for (const event of [
    { action: 'LOGIN_SUCCESS', createdAt: noticedLater, details: { expiredAt: '2026-01-01T00:00:00Z' } },
    { action: 'SESSION_EXPIRED', createdAt: noticedLater, details: null },
    { action: 'SESSION_EXPIRED', createdAt: noticedLater, details: { expiredAt: 'not a date' } },
    { action: 'SESSION_EXPIRED', createdAt: noticedLater, details: ['2026-01-01T00:00:00Z'] },
  ])
    assert.equal(auditEventTime(event), noticedLater);
});
