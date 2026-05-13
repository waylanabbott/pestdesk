import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getQuote } from "@/lib/pricing";
import { sendSms } from "@/lib/twilio";

const rateMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 60 * 60 * 1000;

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateMap.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count++;
  return entry.count > RATE_LIMIT;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: corsHeaders });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    if (isRateLimited(ip)) {
      return json({ error: "Too many requests. Please try again later." }, 429);
    }

    const body = await request.json();
    const { company_id, name, email, phone, pest_type, home_size, details } = body;

    if (!company_id || !phone || !pest_type) {
      return json({ error: "company_id, phone, and pest_type are required" }, 400);
    }

    // Normalize phone to E.164 for Twilio
    const digits = phone.replace(/\D/g, "");
    const e164Phone = digits.length === 10 ? `+1${digits}` : digits.startsWith("1") && digits.length === 11 ? `+${digits}` : `+${digits}`;

    const supabase = createServiceClient();

    const { data: company } = await supabase
      .from("companies")
      .select("id, name, company_context")
      .eq("id", company_id)
      .single();

    if (!company) {
      return json({ error: "Company not found" }, 404);
    }

    const { data: lead } = await supabase
      .from("leads")
      .insert({
        company_id,
        channel: "chat",
        status: "new",
        homeowner_name: name || null,
        homeowner_email: email || null,
        homeowner_phone: e164Phone,
        pest_type,
        summary: [
          `Quote form: ${pest_type}`,
          home_size ? `Home: ${home_size}` : null,
          details ? `Details: ${details}` : null,
        ].filter(Boolean).join(". "),
      })
      .select("id")
      .single();

    if (!lead) {
      return json({ error: "Failed to create lead" }, 500);
    }

    const quote = await getQuote(company_id, pest_type);

    let smsBody: string;

    if (quote) {
      const priceLine =
        quote.service_category === "specialty"
          ? `starting at $${quote.price}`
          : `$${quote.price} for the first visit` +
            (quote.recurring_price
              ? `, $${quote.recurring_price}/visit on a bi-monthly plan`
              : "");

      smsBody =
        `Hi${name ? ` ${name}` : ""}, this is ${company.name}. ` +
        `Based on what you described, here's your estimate:\n\n` +
        `${quote.service.name}: ${priceLine}\n\n` +
        `Includes a full inspection, EPA-approved treatment, and satisfaction guarantee. ` +
        `Family-owned with a 5-star rating on Google.\n\n` +
        `Ready to schedule? Reply here or call 702-746-6612`;

      await supabase
        .from("leads")
        .update({ quoted_price: quote.price })
        .eq("id", lead.id);
    } else {
      smsBody =
        `Hi${name ? ` ${name}` : ""}, this is ${company.name}. ` +
        `Thanks for reaching out about your ${pest_type.toLowerCase()} issue. ` +
        `We'd like to get a few more details to give you an accurate quote. ` +
        `Give us a call at 702-746-6612 or reply here and a team member will follow up shortly.`;
    }

    const smsSid = await sendSms(e164Phone, smsBody);

    if (!smsSid) {
      return json({ error: "We received your request but couldn't send the text. Please call us directly at 702-746-6612." }, 500);
    }

    return json({ success: true, lead_id: lead.id, quoted: !!quote });
  } catch (err) {
    console.error("[quote] Error:", err);
    return json({ error: "Internal server error" }, 500);
  }
}
