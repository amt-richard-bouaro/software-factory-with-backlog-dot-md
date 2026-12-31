import { createHash, randomBytes } from 'node:crypto';

/** 256 bits from the CSPRNG: unguessable, and unrelated to the playlist. */
const TOKEN_BYTES = 32;

/**
 * A new share token, as it goes in the link (43 base64url characters), and
 * the hash to store. The token itself is never stored, so a leaked database
 * doesn't leak working links.
 */
export function newShareToken(): { token: string; hash: string } {
  const token = randomBytes(TOKEN_BYTES).toString('base64url');
  return { token, hash: hashShareToken(token) };
}

/** What `share_links.token_hash` holds for a token: its SHA-256, in hex. */
export function hashShareToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
