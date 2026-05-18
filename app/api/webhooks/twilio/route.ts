import { NextRequest, NextResponse } from "next/server";
import { handleInboundSms } from "@/lib/twilio";
import twilio from "twilio";

function emptyTwiml() {
  return new NextResponse(
    '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
    { headers: { "Content-Type": "text/xml" } }
  );
}

export async function POST(request: NextRequest) {
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!authToken) {
    console.error("TWILIO_AUTH_TOKEN not set — rejecting webhook");
    return new NextResponse("Webhook validation not configured", { status: 500 });
  }

  const sig = request.headers.get("x-twilio-signature") ?? "";
  const url = request.url;
  const cloned = request.clone();
  const formParams = await cloned.formData();
  const params: Record<string, string> = {};
  formParams.forEach((v, k) => { params[k] = String(v); });

  const valid = twilio.validateRequest(authToken, sig, url, params);
  if (!valid) {
    return emptyTwiml();
  }

  const formData = await request.formData();
  const from = formData.get("From") as string | null;
  const body = formData.get("Body") as string | null;
  const to = formData.get("To") as string | null;

  if (!from || !body || !to) {
    return new NextResponse(
      '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
      { headers: { "Content-Type": "text/xml" } }
    );
  }

  const replyText = await handleInboundSms(from, body, to);

  const twiml = replyText
    ? `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(replyText)}</Message></Response>`
    : '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';

  return new NextResponse(twiml, {
    headers: { "Content-Type": "text/xml" },
  });
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
