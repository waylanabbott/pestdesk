import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import twilio from "twilio";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { company_id, phone_number } = await request.json();

  if (!company_id || !phone_number) {
    return NextResponse.json(
      { error: "company_id and phone_number required" },
      { status: 400 }
    );
  }

  // Verify ownership
  const { data: company } = await supabase
    .from("companies")
    .select("id, twilio_phone_number")
    .eq("id", company_id)
    .eq("user_id", user.id)
    .single();

  if (!company) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (company.twilio_phone_number) {
    return NextResponse.json(
      { error: "A phone number is already assigned to this account." },
      { status: 400 }
    );
  }

  const client = twilio(
    process.env.TWILIO_ACCOUNT_SID!,
    process.env.TWILIO_AUTH_TOKEN!
  );

  // Build the voice webhook URL
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://pestdesk.vercel.app";
  const voiceUrl = `${appUrl}/api/voice/inbound`;

  try {
    const purchased = await client.incomingPhoneNumbers.create({
      phoneNumber: phone_number,
      voiceUrl,
      voiceMethod: "POST",
      friendlyName: `PestDesk - ${company_id.slice(0, 8)}`,
    });

    // Save to company record
    const { error } = await supabase
      .from("companies")
      .update({ twilio_phone_number: purchased.phoneNumber })
      .eq("id", company_id);

    if (error) {
      console.error("[voice/numbers/purchase] DB update failed:", error);
      // Number was purchased but DB failed — still return success with the number
    }

    return NextResponse.json({
      ok: true,
      phone_number: purchased.phoneNumber,
      sid: purchased.sid,
    });
  } catch (err: unknown) {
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
