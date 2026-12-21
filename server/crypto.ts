import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/*
 * Learner data is encrypted before it reaches the database (AES-256-GCM). Someone who reads the
 * database or a backup sees only ciphertext for goals, first language, progress and answers.
 * Email and name stay readable because login and administration need them; passwords are hashed.
 */
const secret = (process.env.DATA_ENCRYPTION_KEY ?? '').trim();
if (!secret && process.env.NODE_ENV === 'production') throw new Error('DATA_ENCRYPTION_KEY must be set in production (any long random string). Keep it safe: without it, stored progress cannot be read.');
if (!secret) console.warn('[crypto] DATA_ENCRYPTION_KEY is not set; using a development key.');
const KEY = createHash('sha256').update(secret || 'modern-english-development-key').digest();
const PREFIX = 'enc1:';

export function seal(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', KEY, iv);
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}

/** Values written before encryption was added are returned as they are. */
export function open(value: string | null): string | null {
  if (value === null || !value.startsWith(PREFIX)) return value;
  const raw = Buffer.from(value.slice(PREFIX.length), 'base64');
  const decipher = createDecipheriv('aes-256-gcm', KEY, raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
}

export const sealJson = (value: unknown): string => seal(JSON.stringify(value));
export const openJson = <T>(value: string | null): T | null => { const text = open(value); return text === null ? null : JSON.parse(text) as T; };
