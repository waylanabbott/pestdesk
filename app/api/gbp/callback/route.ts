import { NextRequest, NextResponse } from "next/server";
import { encryptJson } from "@/lib/crypto";
import { createServiceClient } from "@/lib/supabase/server";
import { exchangeGBPCode } from "@/lib/google-business";
import { checkOAuthCallback, clearOAuthNonceCookie } from "@/lib/oauth-state";

export async function GET(request: NextRequest) {
  // Every outcome uses up the nonce, so a state works at most once.
  const response = await handleCallback(request);
  clearOAuthNonceCookie(response, "gbp");
  return response;
}

async function handleCallback(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const rawState = searchParams.get("state");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (!code || !rawState) {
    return NextResponse.redirect(
      `${appUrl}/setup/import?error=missing_params`
    );
  }

  const companyId = await checkOAuthCallback(request, "gbp");
  if (!companyId) {
    return NextResponse.redirect(
      `${appUrl}/setup/import?error=invalid_state`
    );
  }

  try {
    const tokens = await exchangeGBPCode(code);

    const supabase = createServiceClient();
    const { error } = await supabase
      .from("companies")
      .update({ gbp_token: encryptJson(tokens) })
      .eq("id", companyId);

    if (error) {
      console.error("Failed to store GBP tokens:", error);
      return NextResponse.redirect(
        `${appUrl}/setup/import?error=save_failed`
      );
    }

    return NextResponse.redirect(`${appUrl}/setup/import?gbp_connected=true`);
  } catch (err) {
    console.error("GBP OAuth callback error:", err);
    return NextResponse.redirect(
      `${appUrl}/setup/import?error=token_exchange`
    );
  }
}
