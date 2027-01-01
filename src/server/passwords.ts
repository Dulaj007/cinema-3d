import "server-only";
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

/** Work for one password: about a tenth of a second and 32 MB. */
const COST = 2 ** 15;
const derive = (password: string, salt: Buffer, options: ScryptOptions) =>
  new Promise<Buffer>((done, fail) =>
    scrypt(
      password.normalize("NFKC"),
      salt,
      32,
      { ...options, r: 8, p: 1, maxmem: 2 ** 27 },
      (error, key) => (error ? fail(error) : done(key)),
    ),
  );

/** "scrypt$32768$salt$hash" */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, { N: COST });
  return ["scrypt", COST, salt.toString("base64"), key.toString("base64")].join("$");
}

/** Takes as long for somebody who does not exist, so the answer gives nothing away. */
export async function checkPassword(password: string, stored: string | undefined) {
  const [kind, cost, salt, key] = (stored || "").split("$");
  const known = kind === "scrypt" && key;
  const right = known ? Buffer.from(key, "base64") : randomBytes(32);
  const given = await derive(
    password,
    known ? Buffer.from(salt, "base64") : randomBytes(16),
    { N: known ? Number(cost) : COST },
  );
  return timingSafeEqual(given, right) && Boolean(known);
}

export const weakPassword = (password: string) =>
  password.length < 10
    ? "Use at least 10 characters."
    : /^(.)\1+$|^(?:password|cinema|qwerty|12345)/i.test(password)
      ? "That one is easy to guess. Three random words are better."
      : undefined;
