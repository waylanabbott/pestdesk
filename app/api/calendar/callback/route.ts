import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { exchangeCode, getPrimaryCalendarId } from "@/lib/google-calendar";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state"); // company ID

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (!code || !state) {
    return NextResponse.redirect(
      `${appUrl}/setup/calendar?error=missing_params`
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
        google_calendar_token: tokens,
        google_calendar_id: calendarId,
      })
      .eq("id", state);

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
