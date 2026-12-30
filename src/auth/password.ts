import { pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";

// Hash PBKDF2-SHA256 con salt aleatorio por contraseña.
// Formato persistido: pbkdf2:<iteraciones>:<saltHex>:<hashHex>
// Las contraseñas legacy en texto plano se siguen aceptando al loguear
// (verifyPassword) y loginCore las actualiza al formato hasheado.
const ITERATIONS = 100_000;
const KEY_LENGTH = 32;
const PREFIX = "pbkdf2:";
const FORMAT = /^pbkdf2:(\d+):([0-9a-f]+):([0-9a-f]+)$/;

export const hashPassword = (plain: string): string => {
  const salt = randomBytes(16).toString("hex");
  const hash = pbkdf2Sync(plain, salt, ITERATIONS, KEY_LENGTH, "sha256").toString("hex");
  return `${PREFIX}${ITERATIONS}:${salt}:${hash}`;
};

export const isHashedPassword = (stored: string): boolean => FORMAT.test(stored);

export const verifyPassword = (plain: string, stored: string): boolean => {
  const match = FORMAT.exec(stored);
  if (!match) {
    // Legacy: contraseña histórica en texto plano.
    return plain === stored;
  }
  const [, iterations, salt, expectedHex] = match;
  const actual = pbkdf2Sync(plain, salt, Number(iterations), KEY_LENGTH, "sha256");
  const expected = Buffer.from(expectedHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};
