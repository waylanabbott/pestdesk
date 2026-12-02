import { NextRequest, NextResponse } from "next/server";
import { confirmVerificationToken } from "@/lib/email-verification";
import { getIp, rateLimitAsync } from "@/lib/rate-limit";

// Public: the link may be opened on a device where the owner isn't logged in.
export async function GET(request: NextRequest) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const { limited } = await rateLimitAsync("verify-email", getIp(request), 20, 60 * 60 * 1000);
  const token = request.nextUrl.searchParams.get("token");

  if (limited || !token || !(await confirmVerificationToken(token))) {
    return NextResponse.redirect(`${appUrl}/dashboard?email_verified=invalid`);
  }
  return NextResponse.redirect(`${appUrl}/dashboard?email_verified=1`);
}
