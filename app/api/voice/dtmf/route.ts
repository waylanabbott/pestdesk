import { NextRequest, NextResponse } from "next/server";
import { generateTransferTwiml, generateFallbackTwiml } from "@/lib/twilio";
import { createServiceClient } from "@/lib/supabase/server";
import twilio from "twilio";

export async function GET() {
  return NextResponse.json({ status: "ok" });
}

export async function POST(request: NextRequest) {
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (authToken) {
    const sig = request.headers.get("x-twilio-signature") ?? "";
    const cloned = request.clone();
    const formParams = await cloned.formData();
    const params: Record<string, string> = {};
    formParams.forEach((v, k) => { params[k] = String(v); });
    if (!twilio.validateRequest(authToken, sig, request.url, params)) {
      return new NextResponse(
        '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
        { headers: { "Content-Type": "text/xml" } }
      );
    }
  }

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

  // The caller is transferred whether or not the lead could be recorded.
  const { error: leadError } = await supabase.from("leads").insert({
    company_id: companyId,
    channel: "voice",
    status: "handed_off",
    homeowner_phone: callerPhone,
    summary: `Caller pressed 1 for human representative (CallSid: ${callSid ?? "unknown"})`,
  });
  if (leadError) console.error("[voice-dtmf] Recording the transferred call failed:", { call_sid: callSid, error: leadError });

  const twiml = generateTransferTwiml(company.phone);
  return new NextResponse(twiml, {
    headers: { "Content-Type": "text/xml" },
  });
}
