import { NextRequest, NextResponse } from "next/server";
import { generateTransferTwiml, generateFallbackTwiml } from "@/lib/twilio";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET() {
  return NextResponse.json({ status: "ok" });
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const digits = formData.get("Digits") as string | null;
  const companyId =
    request.nextUrl.searchParams.get("company_id") ??
    (formData.get("company_id") as string | null);

  if (digits !== "1" || !companyId) {
    return new NextResponse(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Say>Sorry, I didn\'t understand that. Goodbye.</Say></Response>',
      { headers: { "Content-Type": "text/xml" } }
    );
  }

  const supabase = createServiceClient();
  const { data: company } = await supabase
    .from("companies")
    .select("id, name, phone")
    .eq("id", companyId)
    .single();

  if (!company?.phone) {
    return new NextResponse(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Say>Sorry, we are unable to transfer your call at this time. Please try calling back later.</Say></Response>',
      { headers: { "Content-Type": "text/xml" } }
    );
  }

  // Create a lead record for this DTMF-transferred call
  const callSid = formData.get("CallSid") as string | null;
  const callerPhone = formData.get("From") as string | null;

  await supabase.from("leads").insert({
    company_id: companyId,
    channel: "voice",
    status: "handed_off",
    homeowner_phone: callerPhone,
    summary: `Caller pressed 1 for human representative (CallSid: ${callSid ?? "unknown"})`,
  });

  const twiml = generateTransferTwiml(company.phone);
  return new NextResponse(twiml, {
    headers: { "Content-Type": "text/xml" },
  });
}
