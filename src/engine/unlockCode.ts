// Offline unlock codes: AIQ-XXXXX-XXXXX-CCCCC (10 random chars + 5 check chars).
// Shared by the app (validation) and scripts/make-unlock-codes.ts (generation).
//
// This is a client-side check: it stops guessing and casual sharing of made-up codes, but
// anyone who edits the app's storage can bypass it. Use store billing or a server for real
// enforcement.

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I
const SALT = "aether-iq/university-pass/v1";

function hash32(s: string, seed: number) {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 2654435761);
    h = (h << 13) | (h >>> 19);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return h >>> 0;
}

function check(payload: string) {
  const a = hash32(SALT + payload, 0x9e3779b9);
  const b = hash32(payload + SALT, a);
  let n = (BigInt(a) << 32n) | BigInt(b);
  let out = "";
  for (let i = 0; i < 5; i++) {
    out += ALPHABET[Number(n % 32n)];
    n /= 32n;
  }
  return out;
}

export function normalizeCode(raw: string) {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^AIQ/, "");
}

export function isValidCode(raw: string): boolean {
  const c = normalizeCode(raw);
  if (c.length !== 15 || [...c].some((ch) => !ALPHABET.includes(ch))) return false;
  return check(c.slice(0, 10)) === c.slice(10);
}

export function makeCode(random: () => number = Math.random): string {
  let payload = "";
  for (let i = 0; i < 10; i++) payload += ALPHABET[Math.floor(random() * ALPHABET.length)];
  const full = payload + check(payload);
  return `AIQ-${full.slice(0, 5)}-${full.slice(5, 10)}-${full.slice(10)}`;
}
