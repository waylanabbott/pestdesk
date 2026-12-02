import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendEmailVerification } from "@/lib/resend";

const LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// Only the hash is stored, so a database read can't be turned into a link.
// A new link replaces the previous one.
export async function sendVerificationLink(company: { id: string; name: string; email: string }): Promise<boolean> {
  const token = randomBytes(32).toString("base64url");
  const db = createServiceClient();
  const { error } = await db
    .from("companies")
    .update({
      email_verification_token_hash: hashToken(token),
      email_verification_sent_at: new Date().toISOString(),
    })
    .eq("id", company.id);
  if (error) {
    console.error("[email-verification] Saving the token failed:", error);
    return false;
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://pestdesk.vercel.app";
  const link = `${appUrl}/api/account/verify-email?token=${encodeURIComponent(token)}`;
  return sendEmailVerification({ name: company.name, email: company.email, link });
}

// Marks the company verified and uses up the link. Returns false for an
// unknown, used or expired link.
export async function confirmVerificationToken(token: string): Promise<boolean> {
  const db = createServiceClient();
  const { data: company, error } = await db
    .from("companies")
    .select("id, email_verification_sent_at")
    .eq("email_verification_token_hash", hashToken(token))
    .maybeSingle();
  if (error) {
    console.error("[email-verification] Token lookup failed:", error);
    return false;
  }
  if (!company?.email_verification_sent_at) return false;
  if (Date.now() - new Date(company.email_verification_sent_at).getTime() > LINK_TTL_MS) return false;

  const { error: updateError } = await db
    .from("companies")
    .update({ email_verified_at: new Date().toISOString(), email_verification_token_hash: null })
    .eq("id", company.id)
    .eq("email_verification_token_hash", hashToken(token));
  if (updateError) {
    console.error("[email-verification] Marking verified failed:", updateError);
    return false;
  }
  return true;
}

export async function isEmailVerified(companyId: string): Promise<boolean> {
  const { data, error } = await createServiceClient()
    .from("companies")
    .select("email_verified_at")
    .eq("id", companyId)
    .single();
  if (error) {
    console.error("[email-verification] Status lookup failed:", error);
    return false;
  }
  return !!data?.email_verified_at;
}

// For routes that cost money or send messages: null when allowed, otherwise
// the response to return.
export async function requireVerifiedEmail(companyId: string): Promise<NextResponse | null> {
  if (await isEmailVerified(companyId)) return null;
  return NextResponse.json(
    {
      error: "Confirm your email address first. Use the link we emailed you, or resend it from the banner at the top of the dashboard.",
      code: "email_not_verified",
    },
    { status: 403 }
  );
}
