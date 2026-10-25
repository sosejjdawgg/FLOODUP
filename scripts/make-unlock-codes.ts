// Generate University Pass unlock codes to hand out after a purchase.
// Usage: node scripts/make-unlock-codes.ts [count]   (Node 22.18+ runs TypeScript directly)

import { randomInt } from "node:crypto";
import { isValidCode, makeCode } from "../src/engine/unlockCode.ts";

const count = Math.max(1, Math.min(10000, Number(process.argv[2] ?? 10)));
const random = () => randomInt(0, 2 ** 32) / 2 ** 32;
for (let i = 0; i < count; i++) {
  const code = makeCode(random);
  if (!isValidCode(code)) throw new Error("generated an invalid code");
  console.log(code);
}
