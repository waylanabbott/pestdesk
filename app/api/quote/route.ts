import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getQuote } from "@/lib/pricing";
import { sendSms } from "@/lib/twilio";
import { rateLimitAsync, getIp } from "@/lib/rate-limit";

const ALLOWED_ORIGINS = (process.env.QUOTE_CORS_ORIGINS ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

function getCorsHeaders(request: Request) {
  const origin = request.headers.get("origin") ?? "";
  const allowed =
    ALLOWED_ORIGINS.length === 0 ||
    ALLOWED_ORIGINS.includes(origin);
  return {
    "Access-Control-Allow-Origin": allowed ? origin : ALLOWED_ORIGINS[0] ?? "",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

function json(data: unknown, status = 200, request?: Request) {
  const headers = request ? getCorsHeaders(request) : {};
  return NextResponse.json(data, { status, headers });
}

export async function OPTIONS(request: Request) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request) });
}

export async function POST(request: Request) {
  try {
    const { limited } = await rateLimitAsync("quote", getIp(request), 5, 60 * 60 * 1000);
    if (limited) {
      return json({ error: "Too many requests. Please try again later." }, 429, request);
    }

    const body = await request.json();
    const { company_id, name, email, phone, pest_type, home_size, details } = body;

    if (!company_id || !phone || !pest_type) {
      return json({ error: "company_id, phone, and pest_type are required" }, 400, request);
    }

    // Normalize phone to E.164 for Twilio
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) {
      return json({ error: "Invalid phone number" }, 400, request);
    }
    const e164Phone = digits.length === 10 ? `+1${digits}` : digits.startsWith("1") && digits.length === 11 ? `+${digits}` : `+${digits}`;

    // Rate limit per phone number to prevent SMS spam relay
    const { limited: phoneLimited } = await rateLimitAsync("quote-phone", e164Phone, 2, 60 * 60 * 1000);
    if (phoneLimited) {
      return json({ error: "Quote already sent to this number. Please check your texts or call us." }, 429, request);
    }

    const supabase = createServiceClient();

    const { data: company } = await supabase
      .from("companies")
      .select("id, name, phone, company_context")
      .eq("id", company_id)
      .single();

    if (!company) {
      return json({ error: "Company not found" }, 404, request);
    }

    const { data: lead, error: leadError } = await supabase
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

    if (leadError) console.error("[quote] Creating the lead failed:", leadError);
    if (!lead) {
      return json({ error: "Failed to create lead" }, 500, request);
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
        `Ready to schedule? Reply here or call ${company.phone || "us"}`;

      // The customer still gets their quote if the price cannot be recorded.
      const { error: priceError } = await supabase
        .from("leads")
        .update({ quoted_price: quote.price })
        .eq("id", lead.id);
      if (priceError) console.error("[quote] Saving the quoted price failed:", { lead_id: lead.id, error: priceError });
    } else {
      smsBody =
        `Hi${name ? ` ${name}` : ""}, this is ${company.name}. ` +
        `Thanks for reaching out about your ${pest_type.toLowerCase()} issue. ` +
        `We'd like to get a few more details to give you an accurate quote. ` +
        `Give us a call at ${company.phone || "us"} or reply here and a team member will follow up shortly.`;
    }

    const smsSid = await sendSms(e164Phone, smsBody);

    if (!smsSid) {
      return json({ error: `We received your request but couldn't send the text. Please call us directly at ${company.phone || "our office"}.` }, 500, request);
    }

    return json({ success: true, lead_id: lead.id, quoted: !!quote }, 200, request);
  } catch (err) {
    console.error("[quote] Error:", err);
    return json({ error: "Internal server error" }, 500, request);
  }
}
