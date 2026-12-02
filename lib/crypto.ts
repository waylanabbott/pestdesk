import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

// App-level encryption for credentials and access codes stored in the
// database (AES-256-GCM). A database dump or a leaked service key alone no
// longer reveals them.
//
// Stored format: "enc:v1:" + base64(iv | auth tag | ciphertext). Values
// without the prefix are old plaintext and are returned as they are, so rows
// keep working until they are saved again.
//
// There is deliberately no development fallback key: local dev writes to the
// production database, so anything encrypted with another key would be
// unreadable in production.

const PREFIX = "enc:v1:";
const IV_BYTES = 12;
const TAG_BYTES = 16;

let _key: Buffer | null = null;
function getKey(): Buffer {
  if (_key) return _key;
  const raw = process.env.DATA_ENCRYPTION_KEY;
  if (!raw) throw new Error("DATA_ENCRYPTION_KEY is not set");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("DATA_ENCRYPTION_KEY must be 32 bytes, base64-encoded");
  _key = key;
  return key;
}

export function isEncrypted(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(PREFIX);
}

export function encryptString(plain: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64");
}

// Throws if the value was tampered with or encrypted with another key.
export function decryptString(value: string): string {
  if (!isEncrypted(value)) return value;
  const data = Buffer.from(value.slice(PREFIX.length), "base64");
  const iv = data.subarray(0, IV_BYTES);
  const tag = data.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
  const decipher = createDecipheriv("aes-256-gcm", getKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString("utf8");
}

export function decryptNullable(value: string | null | undefined): string | null {
  return value ? decryptString(value) : null;
}

// For jsonb columns: the encrypted form is stored as a JSON string.
export function encryptJson(value: unknown): string {
  return encryptString(JSON.stringify(value));
}

// Old rows hold the plain object; new rows hold an encrypted string.
export function decryptJson<T>(value: unknown): T | null {
  if (value === null || value === undefined) return null;
  if (isEncrypted(value)) return JSON.parse(decryptString(value)) as T;
  return value as T;
}
