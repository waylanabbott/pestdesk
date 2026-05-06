import { NextRequest, NextResponse } from "next/server";
import { generateVoiceGreetingTwiml } from "@/lib/twilio";
import { createServiceClient } from "@/lib/supabase/server";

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
    .select("id, name")
    .eq("twilio_phone_number", to)
    .single();

  if (!company) {
    return new NextResponse(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Say>This number is not currently active. Goodbye.</Say></Response>',
      { headers: { "Content-Type": "text/xml" } }
    );
  }

  const wsHost = process.env.VOICE_WS_HOST || "localhost:8081";
  const wsProtocol = wsHost.includes("localhost") ? "ws" : "wss";
  const streamUrl = `${wsProtocol}://${wsHost}`;

  const twiml = generateVoiceGreetingTwiml(company.name, streamUrl);

  return new NextResponse(twiml, {
    headers: { "Content-Type": "text/xml" },
  });
}
