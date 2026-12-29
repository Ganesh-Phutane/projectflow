import { createHash, randomBytes } from 'node:crypto';

/** Opaque random token (sent to the client) and its SHA-256 hash (stored in the DB). */
export function generateToken(bytes = 32): { token: string; hash: string } {
  const token = randomBytes(bytes).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
