import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { TEAM_CODE_ALPHABET } from '@hirasa/shared';

/** Volunteers type this to join. 30^8 ≈ 650 billion combinations. */
export function newTeamCode(): string {
  let s = '';
  for (let i = 0; i < 8; i++) s += TEAM_CODE_ALPHABET[randomInt(TEAM_CODE_ALPHABET.length)];
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

/** Long secret that only the admin's phone keeps. Lets it read the incident log and edit the mosque. */
export function newAdminKey(): string {
  return randomBytes(24).toString('base64url');
}

/** We store only hashes, so a database leak does not reveal codes or keys. */
export function hashSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}

export function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
