import { NextRequest, NextResponse } from "next/server";
import { encryptJson } from "@/lib/crypto";
import { createServiceClient } from "@/lib/supabase/server";
import { exchangeCode, getPrimaryCalendarId } from "@/lib/google-calendar";
import { checkOAuthCallback, clearOAuthNonceCookie } from "@/lib/oauth-state";

export async function GET(request: NextRequest) {
  // Every outcome uses up the nonce, so a state works at most once.
  const response = await handleCallback(request);
  clearOAuthNonceCookie(response, "calendar");
  return response;
}

async function handleCallback(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const rawState = searchParams.get("state");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (!code || !rawState) {
    return NextResponse.redirect(
      `${appUrl}/setup/calendar?error=missing_params`
    );
  }

  const companyId = await checkOAuthCallback(request, "calendar");
  if (!companyId) {
    return NextResponse.redirect(
      `${appUrl}/setup/calendar?error=invalid_state`
    );
  }

  try {
    // Exchange authorization code for tokens
    const tokens = await exchangeCode(code);

    // Determine the primary calendar ID
    const calendarId = await getPrimaryCalendarId(
      tokens as Record<string, unknown>
    );

    // Store tokens and calendar ID in the company row
    const supabase = createServiceClient();
    const { error } = await supabase
      .from("companies")
      .update({
        google_calendar_token: encryptJson(tokens),
        google_calendar_id: calendarId,
      })
      .eq("id", companyId);

    if (error) {
      console.error("Failed to store calendar tokens:", error);
      return NextResponse.redirect(
        `${appUrl}/setup/calendar?error=save_failed`
      );
    }

    return NextResponse.redirect(`${appUrl}/setup/calendar?connected=true`);
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return NextResponse.redirect(
      `${appUrl}/setup/calendar?error=token_exchange`
    );
  }
}
