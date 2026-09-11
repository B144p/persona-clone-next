import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

// Carries a reply's not-yet-revealed bubbles between the per-bubble
// requests to /api/chat/next. Encrypted, so the visitor can't read ahead in
// devtools; carried by the client, so no server memory is needed — route
// handlers on Vercel run as serverless functions, and an in-memory Map
// wouldn't reliably survive from one request to the next.
//
// AES-256-GCM authenticates as well as encrypts: a token edited by even
// one character fails to open, rather than decrypting to garbage.

// Each hop mints a fresh token, so this only has to outlast one typing
// delay (≤ 3 s) plus a slow request — generous on purpose.
const TOKEN_TTL_MS = 2 * 60_000;
const IV_BYTES = 12;
const TAG_BYTES = 16;

interface Payload {
  b: string[];
  exp: number;
}

// Throws rather than falling back to a default: a guessable key would let
// anyone decrypt every token, and failing loud surfaces a missing env var
// on the first message instead of silently shipping it.
function key(): Buffer {
  const secret = process.env.BUBBLE_TOKEN_SECRET;
  if (!secret) throw new Error("BUBBLE_TOKEN_SECRET is not set");
  return createHash("sha256").update(secret).digest();
}

export function sealBubbles(bubbles: string[]): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const payload: Payload = { b: bubbles, exp: Date.now() + TOKEN_TTL_MS };
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString(
    "base64url",
  );
}

// null for anything that isn't a live token this server sealed —
// malformed, tampered with, expired, or (same as any of those, from a
// caller's point of view) sealed under a secret that's since rotated away.
// key() has to be inside the try: it throws on a missing secret, and that
// failure needs to collapse to null exactly like a bad token does, not
// escape as an uncaught exception.
export function openBubbles(token: string): string[] | null {
  try {
    const k = key();
    const raw = Buffer.from(token, "base64url");
    if (raw.length <= IV_BYTES + TAG_BYTES) return null;
    const decipher = createDecipheriv(
      "aes-256-gcm",
      k,
      raw.subarray(0, IV_BYTES),
    );
    decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    const plain = Buffer.concat([
      decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)),
      decipher.final(),
    ]).toString("utf8");
    const payload = JSON.parse(plain) as Payload;
    if (!Array.isArray(payload.b) || payload.exp < Date.now()) return null;
    return payload.b;
  } catch {
    return null;
  }
}
