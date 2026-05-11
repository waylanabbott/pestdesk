import { NextRequest, NextResponse } from "next/server";
import { generateInboundTwiml, generateFallbackTwiml } from "@/lib/twilio";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET() {
  return NextResponse.json({ status: "ok" });
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const to = formData.get("To") as string | null;

  if (!to) {
    return new NextResponse(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Say>Sorry, something went wrong.</Say></Response>',
      { headers: { "Content-Type": "text/xml" } }
    );
  }

  const supabase = createServiceClient();
  const { data: company } = await supabase
    .from("companies")
    .select("id, name, phone")
    .eq("twilio_phone_number", to)
    .single();

  if (!company) {
    return new NextResponse(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Say>This number is not currently active. Goodbye.</Say></Response>',
      { headers: { "Content-Type": "text/xml" } }
    );
  }

  const wsHost = process.env.VOICE_WS_HOST;
  if (!wsHost) {
    console.error("[voice] VOICE_WS_HOST not configured");
    return new NextResponse(generateFallbackTwiml(company.name), {
      headers: { "Content-Type": "text/xml" },
    });
  }

  const wsProtocol = wsHost.includes("localhost") ? "ws" : "wss";
  const streamUrl = `${wsProtocol}://${wsHost}`;

  const host = request.headers.get("host") ?? "localhost:3000";
  const protocol = host.includes("localhost") ? "http" : "https";
  const dtmfActionUrl = `${protocol}://${host}/api/voice/dtmf`;

  const callerPhone = formData.get("From") as string | null;

  const twiml = generateInboundTwiml(
    company.name,
    streamUrl,
    company.id,
    dtmfActionUrl,
    callerPhone,
    company.phone
  );

  return new NextResponse(twiml, {
    headers: { "Content-Type": "text/xml" },
  });
}
