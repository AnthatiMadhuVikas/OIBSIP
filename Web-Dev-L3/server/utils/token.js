import crypto from 'crypto';

// Raw token goes in the email link; only the SHA-256 hash is stored in the DB.
export function createToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  return { raw, hash };
}

export const hashToken = (raw) =>
  crypto.createHash('sha256').update(raw).digest('hex');
