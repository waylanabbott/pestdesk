import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// The link in the password reset email lands here:
//   /auth/confirm?token_hash=...&type=recovery
// The token is checked with Supabase on the server, which signs the user in
// through cookies, so the link works in any browser, not only the one that
// asked for it. Only password recovery is accepted.
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");

  const destination = request.nextUrl.clone();
  destination.pathname = "/reset-password";
  destination.search = "";

  if (tokenHash && type === "recovery") {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
    if (!error) return NextResponse.redirect(destination);
    console.error("[auth-confirm] Reset link rejected:", error.message);
  }

  // The reset page shows "This link can't be used" for any error.
  destination.searchParams.set("error", "invalid_link");
  return NextResponse.redirect(destination);
}
