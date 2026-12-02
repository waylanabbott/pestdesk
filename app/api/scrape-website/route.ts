import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { isAdminUser, getImpersonatedCompanyId } from "@/lib/admin";
import { ExternalFetchError, fetchExternalText, validateExternalUrl } from "@/lib/url-validation";

async function getCompanyId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  user: { id: string; email?: string; app_metadata?: Record<string, unknown> }
) {
  if (isAdminUser(user)) {
    const impersonatingId = await getImpersonatedCompanyId();
    if (impersonatingId) return impersonatingId;
  }
  const { data } = await supabase.from("companies").select("id").eq("user_id", user.id).single();
  return data?.id ?? null;
}

export async function POST(request: Request) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { url, company_id } = await request.json();

  if (!url || !company_id) {
    return NextResponse.json(
      { error: "Missing url or company_id" },
      { status: 400 }
    );
  }

  // Verify the user owns this company (or is admin impersonating)
  const userCompanyId = await getCompanyId(supabase, user);
  if (!userCompanyId || userCompanyId !== company_id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // SSRF protection — block private IPs, metadata endpoints, non-HTTP schemes
  const urlCheck = await validateExternalUrl(url);
  if (!urlCheck.valid) {
    return NextResponse.json(
      { error: urlCheck.error || "Invalid URL" },
      { status: 400 }
    );
  }

  try {
    // Save the website URL to the company record
    const { error: urlError } = await supabase
      .from("companies")
      .update({ website_url: url })
      .eq("id", company_id);
    if (urlError) {
      console.error("Scrape: saving the website address failed:", urlError);
      return NextResponse.json({ error: "Could not save the website address" }, { status: 500 });
    }

    // Fetch the website HTML
    const res = await fetchExternalText(url);

    if (res.status < 200 || res.status >= 300) {
      return NextResponse.json(
        { error: `Could not fetch website (HTTP ${res.status})` },
        { status: 422 }
      );
    }

    const html = res.text;

    // Extract candidate logo URLs from raw HTML before stripping tags.
    // Relative paths resolve against the page we ended up on after redirects.
    const logoUrl = extractLogoUrl(html, res.finalUrl);

    // Strip tags, keep text content (rough extraction)
    const textContent = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&#?\w+;/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 12000);

    if (textContent.length < 50) {
      return NextResponse.json(
        { error: "Could not extract enough text from the website" },
        { status: 422 }
      );
    }

    // Use Claude to extract services and pricing
    const client = new Anthropic();
    const message = await client.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 2048,
      messages: [
        {
          role: "user",
          content: `You are analyzing a pest control company's website to extract their services and pricing.

Here is the text content from their website:
---
${textContent}
---

IMPORTANT: Group services the way a pest control company actually sells them:

1. **General Pest Control** (ONE service, category "standard"): Combine all common household pests into a single "General Pest Control" service. This covers ants, cockroaches, spiders, crickets, earwigs, flies, silverfish, centipedes, and similar insects. In the description, list all the specific pests it covers. Do NOT create separate services for each standard pest.

2. **Specialty services** (category "specialty"): Each of these gets its OWN separate service entry because they require different treatment methods and pricing:
   - Bed Bug Treatment
   - Termite Treatment/Inspection
   - Rodent Control/Exclusion
   - Bee/Wasp Removal
   - Scorpion Control
   - Wildlife Removal
   - Commercial Pest Control
   - Any other specialty service found on the site

For each service provide:
- name: the service name
- description: what the service includes
- base_price: one-time/initial treatment price (no $ sign). If a range, use the lower number. If not listed, estimate based on industry standards.
- recurring_price: ongoing service price per visit. For General Pest Control, estimate ~50% of base_price if not listed (recurring is standard for general pest). For specialty services, set to null (usually one-time).
- duration_minutes: estimated duration (30, 60, 90, or 120). Default 60.
- service_category: "standard" or "specialty"
- pests_covered: an array of individual pest names this service covers. For General Pest Control, list every pest type found on the website that falls under standard service (e.g. ["Ants", "Cockroaches", "Spiders", "Crickets", "Earwigs", "Flies", "Silverfish"]). For specialty services, list the specific pest (e.g. ["Bed Bugs"]). Always include common pests even if not explicitly listed on the site — a general pest control service typically covers ants, cockroaches, spiders, crickets, earwigs, and flies at minimum.

Also extract the company phone number if visible.

Also extract a "company_context" block — a short paragraph (3-6 sentences) summarizing key facts about the business that a receptionist would need to know. Include things like:
- Whether they offer free inspections
- Guarantees or warranties (e.g. satisfaction guarantee, re-treatment policy)
- Licensing info
- Eco-friendly/pet-safe products
- Years in business or family-owned status
- Service hours
- Anything else a customer might ask about that isn't captured in the services list

Write it in second person as if briefing the receptionist: "The company offers..." / "They use..." — keep it factual, not salesy.

Also extract:
- "address": the company's physical address if listed (string or null)
- "service_area": an array of city/area names or zip codes the company services. Look for phrases like "serving", "we service", "coverage area", or lists of cities/neighborhoods. Return as an array of strings. If not found, return [].
- "hours": business hours as an array of objects with "day" (e.g. "Monday"), "open" (e.g. "08:00"), "close" (e.g. "17:00"). If not found, return [].

Return ONLY valid JSON in this exact format, no other text:
{
  "services": [
    {
      "name": "string",
      "description": "string",
      "base_price": number,
      "recurring_price": number or null,
      "duration_minutes": number,
      "price_estimated": boolean,
      "service_category": "standard" or "specialty",
      "pests_covered": ["string"]
    }
  ],
  "phone": "string or null",
  "company_name": "string or null",
  "company_context": "string",
  "address": "string or null",
  "service_area": ["string"],
  "hours": [{"day": "string", "open": "HH:MM", "close": "HH:MM"}]
}`,
        },
      ],
    });

    const textBlock = message.content.find(
      (block): block is Anthropic.TextBlock => block.type === "text"
    );

    if (!textBlock) {
      return NextResponse.json(
        { error: "Failed to analyze website content" },
        { status: 500 }
      );
    }

    // Parse the JSON from Claude's response
    const jsonMatch = textBlock.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json(
        { error: "Failed to parse extracted services" },
        { status: 500 }
      );
    }

    const rawExtracted = JSON.parse(jsonMatch[0]);

    const ALLOWED_FIELDS = new Set([
      "services", "phone", "company_name", "company_context",
      "address", "service_area", "hours",
    ]);
    const extracted: Record<string, unknown> = {};
    for (const key of Object.keys(rawExtracted)) {
      if (ALLOWED_FIELDS.has(key)) extracted[key] = rawExtracted[key];
    }

    // Fetch current company data to detect conflicts
    const { data: currentCompany } = await supabase
      .from("companies")
      .select("company_context, service_area, service_start_time, service_end_time, logo_url")
      .eq("id", company_id)
      .single();

    const serviceArea = extracted.service_area as string[] | undefined;
    const incomingServiceArea = serviceArea && serviceArea.length > 0
      ? serviceArea.join(", ")
      : null;

    let incomingStart: string | null = null;
    let incomingEnd: string | null = null;
    const hours = extracted.hours as { open: string; close: string }[] | undefined;
    if (hours && hours.length > 0) {
      const opens = hours.map((h) => h.open).sort();
      const closes = hours.map((h) => h.close).sort();
      incomingStart = opens[0];
      incomingEnd = closes[closes.length - 1];
    }

    // Build conflict list
    type Change = { field: string; label: string; current: string | null; incoming: string | null; conflict: boolean; db_field: string };
    const changes: Change[] = [];
    function addChange(field: string, label: string, current: string | null, incoming: string | null, dbField: string) {
      if (!incoming) return;
      const conflict = !!current && current !== incoming;
      changes.push({ field, label, current, incoming, conflict, db_field: dbField });
    }

    addChange("company_context", "Business Info", currentCompany?.company_context ?? null, (extracted.company_context as string) ?? null, "company_context");
    addChange("service_area", "Service Area", currentCompany?.service_area ?? null, incomingServiceArea, "service_area");
    addChange("service_start_time", "Service Start", currentCompany?.service_start_time ?? null, incomingStart, "service_start_time");
    addChange("service_end_time", "Service End", currentCompany?.service_end_time ?? null, incomingEnd, "service_end_time");

    // Save logo separately so it never gets lost in a batch failure
    if (logoUrl) {
      const { error: logoErr } = await supabase
        .from("companies")
        .update({ logo_url: logoUrl })
        .eq("id", company_id);
      if (logoErr) console.error("Logo save failed:", logoErr);
    }

    // Auto-apply only empty fields
    const autoApply: Record<string, unknown> = {};
    for (const change of changes) {
      if (!change.conflict) {
        autoApply[change.db_field] = change.incoming;
      }
    }
    if (Object.keys(autoApply).length > 0) {
      const { error: applyError } = await supabase.from("companies").update(autoApply).eq("id", company_id);
      if (applyError) {
        console.error("Scrape: saving the imported details failed:", applyError);
        return NextResponse.json(
          { error: "The website was read, but its details could not be saved" },
          { status: 500 }
        );
      }
    }

    const conflicts = changes.filter((c) => c.conflict);

    return NextResponse.json({ ...extracted, conflicts, logo_url: logoUrl ?? null });
  } catch (err) {
    if (err instanceof ExternalFetchError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    console.error("Scrape error:", err);
    return NextResponse.json(
      {
        error: "Failed to scrape website",
      },
      { status: 500 }
    );
  }
}

function extractLogoUrl(html: string, baseUrl: string): string | null {
  const resolve = (src: string) => {
    if (!src) return null;
    try { return new URL(src, baseUrl).href; } catch { return null; }
  };

  // 1. <img> with "logo" in src, alt, class, or id — most reliable signal
  const logoImgRegex = /<img[^>]*(?:src|alt|class|id)=["'][^"']*logo[^"']*["'][^>]*>/gi;
  const logoImgs = html.match(logoImgRegex);
  if (logoImgs) {
    const srcLogoFirst = [...logoImgs].sort((a, b) => {
      const aInSrc = /src=["'][^"']*logo/i.test(a) ? 0 : 1;
      const bInSrc = /src=["'][^"']*logo/i.test(b) ? 0 : 1;
      return aInSrc - bInSrc;
    });
    for (const tag of srcLogoFirst) {
      if (/wikipedia\.org|google\.com|facebook\.com|yelp\.com/i.test(tag)) continue;
      const srcMatch = tag.match(/src=["']([^"']+)["']/i);
      if (srcMatch) {
        const url = resolve(srcMatch[1]);
        if (url) return url;
      }
    }
  }

  // 3. First <img> inside <header> or <nav>
  const headerMatch = html.match(/<(?:header|nav)[^>]*>([\s\S]*?)<\/(?:header|nav)>/i);
  if (headerMatch) {
    const imgMatch = headerMatch[1].match(/<img[^>]+src=["']([^"']+)["']/i);
    if (imgMatch) {
      const url = resolve(imgMatch[1]);
      if (url) return url;
    }
  }

  // 4. Open Graph image (og:image) — fallback, often a hero/badge not the logo
  const ogMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
    ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  if (ogMatch) {
    const url = resolve(ogMatch[1]);
    if (url) return url;
  }

  // 5. <link rel="icon"> or <link rel="apple-touch-icon"> (favicon as fallback)
  const iconMatch = html.match(/<link[^>]+rel=["']apple-touch-icon["'][^>]+href=["']([^"']+)["']/i)
    ?? html.match(/<link[^>]+rel=["']icon["'][^>]+href=["']([^"']+)["']/i);
  if (iconMatch) {
    const url = resolve(iconMatch[1]);
    if (url) return url;
  }

  return null;
}
