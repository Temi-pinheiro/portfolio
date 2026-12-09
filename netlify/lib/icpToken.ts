import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

// A signature on each ICP read, so "Email me my read" (icp-email.mts) only
// ever sends a read this site wrote, to the person it was written for, and
// can't be used to mail anything else from temipinheiro.com.
//
// The key is derived from SENDBYTE_API_KEY, which both functions already
// have: no extra secret to set up. Rotating the Sendbyte key makes old
// tokens fail, which only means a visitor with an old read can't email it.

const MAX_AGE = 24 * 60 * 60_000;

const key = () => {
  const secret = process.env.SENDBYTE_API_KEY;
  return secret ? createHash('sha256').update(`icp-read-v1\n${secret}`).digest() : null;
};

const sign = (k: Buffer, at: number, name: string, read: string) =>
  createHmac('sha256', k).update(`${at}\n${name}\n${read}`).digest('hex');

// "<time>.<signature>", or null when there's no key to sign with.
export const signRead = (name: string, read: string) => {
  const k = key();
  if (!k) return null;
  const at = Date.now();
  return `${at}.${sign(k, at, name, read)}`;
};

// The signature, if the token matches this name and read and is under a day
// old; otherwise null.
export const checkRead = (token: unknown, name: string, read: string) => {
  const k = key();
  if (!k || typeof token !== 'string') return null;
  const [at, sig] = token.split('.');
  const time = Number(at);
  if (!sig || !Number.isFinite(time) || Date.now() - time > MAX_AGE || time > Date.now() + 60_000) {
    return null;
  }
  const want = Buffer.from(sign(k, time, name, read), 'hex');
  const got = Buffer.from(sig, 'hex');
  return got.length === want.length && timingSafeEqual(got, want) ? sig : null;
};
