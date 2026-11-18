import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// The "Set my new password" button on /auth/confirm posts the token here.
// It is checked with Supabase on the server, which signs the user in through
// cookies, so the link works in any browser, not only the one that asked for
// it. Only a POST uses the token: an email scanner that merely opens the link
// never gets this far.
export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const tokenHash = form?.get("token_hash");

  const destination = request.nextUrl.clone();
  destination.pathname = "/reset-password";
  destination.search = "";

  if (typeof tokenHash === "string" && tokenHash) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
    // 303 so the browser follows with a GET.
    if (!error) return NextResponse.redirect(destination, 303);
    console.error("[auth-confirm] Reset link rejected:", error.message);
  }

  // The reset page shows "This link can't be used" for any error.
  destination.searchParams.set("error", "invalid_link");
  return NextResponse.redirect(destination, 303);
}
