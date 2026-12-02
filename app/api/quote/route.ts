import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getQuote } from "@/lib/pricing";
import { sendSms } from "@/lib/twilio";
import { rateLimitAsync, getIp } from "@/lib/rate-limit";
import { QUOTE_PEST_TYPES } from "@/lib/pest-presets";
import { flagEarlierDuplicates, screenAgainstRecent, screeningColumns } from "@/lib/lead-screening-store";

const HOUR = 60 * 60 * 1000;
const MAX_NAME = 80;
const MAX_EMAIL = 254;
const MAX_HOME_SIZE = 60;
const MAX_DETAILS = 1000;

// CORS only decides whether a browser may read the reply. The reply is
// readable from anywhere so a form always sees its error message; whether the
// request is acted on is decided by isAllowedOrigin below.
function getCorsHeaders(request: Request) {
  return {
    "Access-Control-Allow-Origin": request.headers.get("origin") ?? "",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

function originOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url.includes("://") ? url : `https://${url}`).origin;
  } catch {
    return null;
  }
}

// A quote may only be requested from the company's own website (with or
// without "www.") or from PestDesk itself. A request with no Origin header
// did not come from a browser form, so it is refused too.
function isAllowedOrigin(request: Request, websiteUrl: string | null): boolean {
  const origin = originOf(request.headers.get("origin"));
  if (!origin) return false;

  const allowed = new Set<string>();
  const site = originOf(websiteUrl);
  if (site) {
    const { protocol, host } = new URL(site);
    const bare = host.replace(/^www\./, "");
    allowed.add(`${protocol}//${bare}`);
    allowed.add(`${protocol}//www.${bare}`);
  }
  const app = originOf(process.env.NEXT_PUBLIC_APP_URL);
  if (app) allowed.add(app);
  const self = originOf(request.url);
  if (self) allowed.add(self);

  return allowed.has(origin);
}

// Ten digits, or eleven starting with 1, where the area code and the exchange
// both start with 2-9. Returns the number as +1XXXXXXXXXX, or null.
function usPhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  const ten = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(ten) ? `+1${ten}` : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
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
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return json({ error: "Invalid request" }, 400, request);
    }

    // People never see the "website" field. A bot that fills it in is told it
    // worked, and nothing is saved or sent.
    if (text(body.website)) {
      return json({ success: true }, 200, request);
    }

    const { limited } = await rateLimitAsync("quote", getIp(request), 5, HOUR);
    if (limited) {
      return json(
        { error: "You've sent a few requests already. Please try again in an hour, or give us a call." },
        429,
        request
      );
    }

    const company_id = text(body.company_id);
    const name = text(body.name);
    const email = text(body.email);
    const pest_type = text(body.pest_type);
    const home_size = text(body.home_size);
    const details = text(body.details);

    if (!company_id || !text(body.phone) || !pest_type) {
      return json({ error: "company_id, phone, and pest_type are required" }, 400, request);
    }
    if (!/^[0-9a-f-]{36}$/i.test(company_id)) {
      return json({ error: "Company not found" }, 404, request);
    }
    if (name.length > MAX_NAME) {
      return json({ error: `Please keep your name under ${MAX_NAME} characters.` }, 400, request);
    }
    if (details.length > MAX_DETAILS) {
      return json({ error: `Please keep the details under ${MAX_DETAILS} characters.` }, 400, request);
    }
    if (email.length > MAX_EMAIL || home_size.length > MAX_HOME_SIZE) {
      return json({ error: "Invalid request" }, 400, request);
    }
    if (!(QUOTE_PEST_TYPES as readonly string[]).includes(pest_type)) {
      return json({ error: "Please choose a pest from the list." }, 400, request);
    }
    const e164Phone = usPhone(text(body.phone));
    if (!e164Phone) {
      return json({ error: "Please enter a 10-digit US phone number." }, 400, request);
    }

    const supabase = createServiceClient();

    const { data: company } = await supabase
      .from("companies")
      .select("id, name, phone, company_context, website_url")
      .eq("id", company_id)
      .single();

    if (!company) {
      return json({ error: "Company not found" }, 404, request);
    }

    if (!isAllowedOrigin(request, company.website_url)) {
      console.warn("[quote] Refused origin:", {
        company_id,
        origin: request.headers.get("origin"),
      });
      return json({ error: "This form can't be used from this site." }, 403, request);
    }

    // At most 3 quote texts to one number per day, whichever company is asked.
    // Checked last so that only a request that would really send a text counts.
    const { limited: phoneLimited } = await rateLimitAsync("quote-phone", e164Phone, 3, 24 * HOUR);
    if (phoneLimited) {
      return json(
        { error: "We've already texted a quote to this number today. Please check your texts or give us a call." },
        429,
        request
      );
    }

    // Screen before any price or text goes out (lib/lead-screening.ts).
    const screening = await screenAgainstRecent(supabase, company_id, {
      name: name || null,
      phone: e164Phone,
      pestType: pest_type,
      message: details || "",
    });

    const { data: lead, error: leadError } = await supabase
      .from("leads")
      .insert({
        company_id,
        channel: "chat",
        status: screening.flagged ? "unqualified" : "new",
        ...screeningColumns(screening),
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

    if (screening.flagged) {
      await flagEarlierDuplicates(supabase, company_id, screening, name || null);
      console.log("[quote] Held by screening; no quote or text sent", {
        lead_id: lead.id,
        category: screening.category,
        score: screening.score,
      });
      // Same answer a real request gets, so the sender learns nothing.
      return json({ success: true, quoted: false }, 200, request);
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

    const smsSid = await sendSms(e164Phone, smsBody, company.id);

    if (!smsSid) {
      return json({ error: `We received your request but couldn't send the text. Please call us directly at ${company.phone || "our office"}.` }, 500, request);
    }

    return json({ success: true, lead_id: lead.id, quoted: !!quote }, 200, request);
  } catch (err) {
    console.error("[quote] Error:", err);
    return json({ error: "Internal server error" }, 500, request);
  }
}
