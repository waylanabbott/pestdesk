import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import twilio from "twilio";

export async function POST(request: NextRequest) {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { phone_number } = await request.json();

  if (!phone_number) {
    return NextResponse.json(
      { error: "phone_number required" },
      { status: 400 }
    );
  }

  const db = createServiceClient();

  const { data: company } = await db
    .from("companies")
    .select("id, twilio_phone_number")
    .eq("id", auth.companyId)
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
      console.error("[voice/numbers/purchase] DB update failed:", error);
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
