import { randomBytes } from 'crypto';

/**
 * Generates a cryptographically random 12-character password
 * using upper/lowercase letters, digits, and safe symbols.
 * Excludes ambiguous characters (O, 0, l, 1, I).
 */
export function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  const bytes = randomBytes(12);
  return Array.from(bytes)
    .map((b) => chars[b % chars.length])
    .join('');
}
