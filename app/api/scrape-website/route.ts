import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";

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

  try {
    // Save the website URL to the company record
    await supabase
      .from("companies")
      .update({ website_url: url })
      .eq("id", company_id);

    // Fetch the website HTML
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; PestDeskBot/1.0; +https://pestdesk.ai)",
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Could not fetch website (HTTP ${res.status})` },
        { status: 422 }
      );
    }

    const html = await res.text();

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

Extract all pest control services you can find. For each service, provide:
- name: the service name (e.g. "Ant Treatment", "General Pest Control", "Rodent Exclusion")
- description: a brief description of what the service includes
- base_price: the one-time/initial treatment price as a number (no $ sign). If a range is given, use the lower number. If no price is listed, estimate a reasonable price based on industry standards and note it.
- recurring_price: the recurring/ongoing service price per visit (if mentioned on the site). If not listed, estimate it as roughly half of base_price for standard pest services (ants, cockroaches, spiders, crickets, earwigs, flies, general pest control). For specialty services (bed bugs, termites, rodents, bees, wildlife), set to null since they're usually one-time treatments.
- duration_minutes: estimated duration (30, 60, 90, or 120). Default to 60 if not specified.
- service_category: "standard" if the service covers common household pests typically included in a general pest control plan (ants, cockroaches, spiders, crickets, earwigs, flies, silverfish, centipedes, general/residential pest control). "specialty" for everything else (bed bugs, termites, rodents, bees, wasps, scorpions, wildlife, commercial).

Also extract the company phone number if visible.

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
      "service_category": "standard" or "specialty"
    }
  ],
  "phone": "string or null",
  "company_name": "string or null"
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

    const extracted = JSON.parse(jsonMatch[0]);

    return NextResponse.json(extracted);
  } catch (err) {
    console.error("Scrape error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to scrape website",
      },
      { status: 500 }
    );
  }
}
