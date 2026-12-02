import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { requireVerifiedEmail } from "@/lib/email-verification";
import { parsePlanChoice } from "@/lib/plans";
import { rateLimitAsync } from "@/lib/rate-limit";
import twilio from "twilio";

// Twilio numbers cost the platform money every month.
const PENDING_NUMBER = "pending";

export async function POST(request: NextRequest) {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const unverified = await requireVerifiedEmail(auth.companyId);
  if (unverified) return unverified;

  const { limited } = await rateLimitAsync("voice-number-purchase", auth.companyId, 3, 60 * 60 * 1000);
  if (limited) {
    return NextResponse.json(
      { error: "Too many purchase attempts. Please try again in an hour." },
      { status: 429 }
    );
  }

  const { phone_number } = await request.json();

  if (typeof phone_number !== "string" || !/^\+[1-9]\d{7,14}$/.test(phone_number)) {
    return NextResponse.json(
      { error: "phone_number must be in +15551234567 format" },
      { status: 400 }
    );
  }

  const db = createServiceClient();

  const { data: company, error: companyError } = await db
    .from("companies")
    .select("id, plan, stripe_subscription_id, payment_failed, stripe_connect_charges_enabled, twilio_phone_number")
    .eq("id", auth.companyId)
    .single();

  if (companyError || !company) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const onPaidPlan =
    !!parsePlanChoice(company.plan) && !!company.stripe_subscription_id && !company.payment_failed;
  if (!onPaidPlan) {
    return NextResponse.json(
      { error: "A phone number needs an active paid plan. Choose a plan in Settings > Billing." },
      { status: 403 }
    );
  }
  if (!company.stripe_connect_charges_enabled) {
    return NextResponse.json(
      { error: "Finish setting up payments in Settings > Payments before buying a number." },
      { status: 403 }
    );
  }

  if (company.twilio_phone_number) {
    return NextResponse.json(
      { error: "A phone number is already assigned to this account." },
      { status: 400 }
    );
  }

  // Claim the slot before paying Twilio, so two requests at once can't both buy.
  const { data: claimed, error: claimError } = await db
    .from("companies")
    .update({ twilio_phone_number: `${PENDING_NUMBER}:${auth.companyId}` })
    .eq("id", auth.companyId)
    .is("twilio_phone_number", null)
    .select("id");
  if (claimError) {
    console.error("[voice/numbers/purchase] Claim failed:", claimError);
    return NextResponse.json({ error: "Failed to purchase number." }, { status: 500 });
  }
  if (!claimed?.length) {
    return NextResponse.json(
      { error: "A phone number is already assigned to this account." },
      { status: 400 }
    );
  }

  const releaseClaim = async () => {
    const { error } = await db
      .from("companies")
      .update({ twilio_phone_number: null })
      .eq("id", auth.companyId)
      .eq("twilio_phone_number", `${PENDING_NUMBER}:${auth.companyId}`);
    if (error) console.error("[voice/numbers/purchase] Releasing the claim failed:", error);
  };

  const client = twilio(
    process.env.TWILIO_ACCOUNT_SID!,
    process.env.TWILIO_AUTH_TOKEN!
  );

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://pestdesk.vercel.app";
  const voiceUrl = `${appUrl}/api/voice/inbound`;

  try {
    const purchased = await client.incomingPhoneNumbers.create({
      phoneNumber: phone_number,
      voiceUrl,
      voiceMethod: "POST",
      friendlyName: `PestDesk - ${auth.companyId.slice(0, 8)}`,
    });

    const { error } = await db
      .from("companies")
      .update({ twilio_phone_number: purchased.phoneNumber })
      .eq("id", auth.companyId);

    if (error) {
      // The number is bought but not saved; it needs to be attached by hand.
      console.error("[voice/numbers/purchase] DB update failed:", { sid: purchased.sid, error });
    }

    return NextResponse.json({
      ok: true,
      phone_number: purchased.phoneNumber,
      sid: purchased.sid,
    });
  } catch (err: unknown) {
    await releaseClaim();
    const message = err instanceof Error ? err.message : String(err);
    console.error("[voice/numbers/purchase] Twilio error:", message);

    if (message.includes("not available")) {
      return NextResponse.json(
        { error: "That number is no longer available. Please search again." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Failed to purchase number. Check your Twilio account and billing." },
      { status: 500 }
    );
  }
}
