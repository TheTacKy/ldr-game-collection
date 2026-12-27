import { createHmac, randomBytes, randomUUID } from 'node:crypto';

/** 32 letters and digits, leaving out i, l, o and u, which are easy to misread. */
const ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz';
const LENGTH = 10;
const SECRET = randomBytes(32);
const VALID = new RegExp(`^[${ALPHABET}]{${LENGTH}}$`);

/**
 * A room's code, such as 7k2m9xq4hd, made with HMAC-SHA-256. The code is the
 * only thing that lets someone in, so it must be impossible to guess: ten
 * characters give 2^50 possibilities, and the secret never leaves this server.
 */
export function newCode(): string {
  for (;;) {
    const hash = createHmac('sha256', SECRET).update(randomUUID()).digest();
    // 32 characters is 5 bits, so each byte maps evenly.
    const code = Array.from(hash.subarray(0, LENGTH), (byte) => ALPHABET[byte & 31]).join('');
    if (/\d/.test(code) && /[a-z]/.test(code)) return code;
  }
}

/** Forgives capitals and look-alike characters. Returns null if it can't be a code. */
export function readCode(text: string): string | null {
  const code = text.toLowerCase().replace(/[il]/g, '1').replace(/o/g, '0');
  return VALID.test(code) ? code : null;
}
