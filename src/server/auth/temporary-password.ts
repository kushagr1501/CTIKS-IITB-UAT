import { randomInt } from 'node:crypto';

export const TEMPORARY_PASSWORD_HOURS = 24;
export const TEMPORARY_PASSWORD_EXPIRED = 'TEMPORARY_PASSWORD_EXPIRED';

// No 0/o, 1/i/l: these passwords are often read aloud or typed from a phone.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const GROUPS = 3;
const GROUP_LENGTH = 4;

export function createTemporaryPassword(now = new Date()) {
  const group = () =>
    Array.from({ length: GROUP_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  return {
    password: Array.from({ length: GROUPS }, group).join('-'),
    expiresAt: new Date(now.getTime() + TEMPORARY_PASSWORD_HOURS * 60 * 60 * 1000),
  };
}
