import { createHmac, timingSafeEqual } from "crypto";

const SECRET = process.env.OAUTH_STATE_SECRET || process.env.CRON_SECRET || "fallback-change-me";

export function signState(companyId: string): string {
  const sig = createHmac("sha256", SECRET).update(companyId).digest("hex").slice(0, 16);
  return `${companyId}.${sig}`;
}

export function verifyState(state: string): string | null {
  const dot = state.lastIndexOf(".");
  if (dot === -1) return null;

  const companyId = state.slice(0, dot);
  const sig = state.slice(dot + 1);

  const expected = createHmac("sha256", SECRET).update(companyId).digest("hex").slice(0, 16);

  try {
    const sigBuf = Buffer.from(sig, "hex");
    const expectedBuf = Buffer.from(expected, "hex");
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!timingSafeEqual(sigBuf, expectedBuf)) return null;
  } catch {
    return null;
  }

  return companyId;
}
