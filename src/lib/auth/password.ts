import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 } as const;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, KEY_LENGTH, SCRYPT_OPTIONS).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (typeof password !== "string" || password.length === 0 || password.length > 256) {
    return false;
  }

  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;

  if (
    !salt ||
    salt.length > 128 ||
    keyHex.length !== KEY_LENGTH * 2 ||
    !/^[0-9a-f]+$/i.test(keyHex)
  ) {
    return false;
  }

  const expectedBuffer = Buffer.from(keyHex, "hex");
  const actualBuffer = scryptSync(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);
  if (actualBuffer.length !== expectedBuffer.length) return false;

  return timingSafeEqual(actualBuffer, expectedBuffer);
}

/**
 * Comparação em tempo constante para strings UTF-8 (ex: usuário/senha de env).
 */
export function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    // Executa comparação dummy para manter tempo similar
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}
