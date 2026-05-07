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

  const { area_code } = await request.json();

  if (!area_code || !/^\d{3}$/.test(area_code)) {
    return NextResponse.json(
      { error: "Valid 3-digit area code required" },
      { status: 400 }
    );
  }

  const client = twilio(
    process.env.TWILIO_ACCOUNT_SID!,
    process.env.TWILIO_AUTH_TOKEN!
  );

  try {
    const numbers = await client
      .availablePhoneNumbers("US")
      .local.list({ areaCode: parseInt(area_code), limit: 5 });

    return NextResponse.json({
      numbers: numbers.map((n) => ({
        phone_number: n.phoneNumber,
        friendly_name: n.friendlyName,
        locality: n.locality,
        region: n.region,
      })),
    });
  } catch (err) {
    console.error("[voice/numbers/search] Twilio error:", err);
    return NextResponse.json(
      { error: "Failed to search for numbers. Check your Twilio account." },
      { status: 500 }
    );
  }
}
