import { NextResponse } from "next/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { sendVerificationLink } from "@/lib/email-verification";
import { rateLimitAsync } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST() {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { limited } = await rateLimitAsync("resend-verification", auth.companyId, 3, 60 * 60 * 1000);
  if (limited) {
    return NextResponse.json({ error: "Too many emails sent. Please try again in an hour." }, { status: 429 });
  }

  const db = createServiceClient();
  const { data: company, error } = await db
    .from("companies")
    .select("id, name, user_id, email_verified_at")
    .eq("id", auth.companyId)
    .single();
  if (error || !company) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (company.email_verified_at) return NextResponse.json({ verified: true });

  // Always the owner's login email, so an admin impersonating the company
  // doesn't get the link.
  const { data: owner, error: ownerError } = await db.auth.admin.getUserById(company.user_id);
  if (ownerError || !owner.user?.email) {
    console.error("[resend-verification] Owner lookup failed:", ownerError);
    return NextResponse.json({ error: "Could not send the email" }, { status: 500 });
  }

  const sent = await sendVerificationLink({ id: company.id, name: company.name, email: owner.user.email });
  if (!sent) return NextResponse.json({ error: "Could not send the email. Please try again." }, { status: 502 });
  return NextResponse.json({ sent: true });
}
