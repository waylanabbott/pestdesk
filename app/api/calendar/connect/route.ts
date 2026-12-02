import { NextResponse } from "next/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { getAuthUrl } from "@/lib/google-calendar";
import { createOAuthState, setOAuthNonceCookie } from "@/lib/oauth-state";

export async function GET() {
  const auth = await getAuthedCompanyId();
  if (!auth) {
    return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"));
  }

  const { state, nonce } = createOAuthState("calendar", auth.companyId, auth.userId);
  const response = NextResponse.redirect(getAuthUrl(state));
  setOAuthNonceCookie(response, "calendar", nonce);
  return response;
}
