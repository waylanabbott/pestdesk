import { NextRequest, NextResponse } from "next/server";
import { handleInboundSms } from "@/lib/twilio";

export async function POST(request: NextRequest) {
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
