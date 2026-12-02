import { NextResponse } from "next/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { getGBPAuthUrl } from "@/lib/google-business";
import { createOAuthState, setOAuthNonceCookie } from "@/lib/oauth-state";

export async function GET() {
  const auth = await getAuthedCompanyId();
  if (!auth) {
    return NextResponse.redirect(
      new URL("/login", process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000")
    );
  }

  const { state, nonce } = createOAuthState("gbp", auth.companyId, auth.userId);
  const response = NextResponse.redirect(getGBPAuthUrl(state));
  setOAuthNonceCookie(response, "gbp", nonce);
  return response;
}
