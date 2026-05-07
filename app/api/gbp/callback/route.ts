import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { exchangeGBPCode } from "@/lib/google-business";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (!code || !state) {
    return NextResponse.redirect(
      `${appUrl}/setup/import?error=missing_params`
    );
  }

  try {
    const tokens = await exchangeGBPCode(code);

    const supabase = createServiceClient();
    const { error } = await supabase
      .from("companies")
      .update({ gbp_token: tokens })
      .eq("id", state);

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
