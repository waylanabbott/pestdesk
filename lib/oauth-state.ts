import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import type { NextRequest, NextResponse } from "next/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

// The OAuth state is signed and carries a random nonce that is also kept in an
// httpOnly cookie. The callback only accepts a state whose nonce matches the
// browser's cookie and whose user and company match the logged-in session, then
// clears the cookie so the state can't be used twice. Without this, an attacker
// could send a victim a consent link carrying the attacker's state and get the
// victim's Google tokens saved on the attacker's company.

export type OAuthProvider = "calendar" | "gbp";

const STATE_TTL_SECONDS = 10 * 60;

let _secret: string | null = null;
function getSecret(): string {
  if (_secret) return _secret;
  const s = process.env.OAUTH_STATE_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("OAUTH_STATE_SECRET must be set in production");
    }
    return "dev-only-oauth-fallback";
  }
  _secret = s;
  return s;
}

function sign(payload: string): string {
  return createHmac("sha256", getSecret()).update(payload).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  return aBuf.length === bBuf.length && timingSafeEqual(aBuf, bBuf);
}

function cookieName(provider: OAuthProvider): string {
  return `pestdesk_oauth_${provider}`;
}

type StatePayload = { p: OAuthProvider; c: string; u: string; n: string; e: number };

export function createOAuthState(provider: OAuthProvider, companyId: string, userId: string) {
  const nonce = randomBytes(16).toString("hex");
  const payload: StatePayload = {
    p: provider,
    c: companyId,
    u: userId,
    n: nonce,
    e: Math.floor(Date.now() / 1000) + STATE_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return { state: `${encoded}.${sign(encoded)}`, nonce };
}

export function setOAuthNonceCookie(response: NextResponse, provider: OAuthProvider, nonce: string) {
  response.cookies.set(cookieName(provider), nonce, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Lax still sends the cookie on Google's top-level redirect back to us.
    sameSite: "lax",
    path: "/api",
    maxAge: STATE_TTL_SECONDS,
  });
}

export function clearOAuthNonceCookie(response: NextResponse, provider: OAuthProvider) {
  response.cookies.set(cookieName(provider), "", { path: "/api", maxAge: 0 });
}

// Returns the company and user the state was issued for, or null if the state
// is forged, expired, for another provider, or not from this browser.
function verifyOAuthState(
  state: string,
  provider: OAuthProvider,
  cookieNonce: string | null
): { companyId: string; userId: string } | null {
  if (!cookieNonce) return null;
  const dot = state.lastIndexOf(".");
  if (dot === -1) return null;
  const encoded = state.slice(0, dot);
  if (!safeEqual(state.slice(dot + 1), sign(encoded))) return null;

  let payload: StatePayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (payload.p !== provider) return null;
  if (typeof payload.e !== "number" || payload.e < Date.now() / 1000) return null;
  if (typeof payload.n !== "string" || !safeEqual(payload.n, cookieNonce)) return null;
  return { companyId: payload.c, userId: payload.u };
}

// The company to save tokens for, or null if the callback must be rejected.
export async function checkOAuthCallback(
  request: NextRequest,
  provider: OAuthProvider
): Promise<string | null> {
  const rawState = request.nextUrl.searchParams.get("state");
  if (!rawState) return null;
  const cookieNonce = request.cookies.get(cookieName(provider))?.value ?? null;
  const issued = verifyOAuthState(rawState, provider, cookieNonce);
  if (!issued) return null;

  const auth = await getAuthedCompanyId();
  if (!auth || auth.userId !== issued.userId || auth.companyId !== issued.companyId) return null;
  return issued.companyId;
}
