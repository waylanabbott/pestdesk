import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { rateLimitAsync, getIp } from "@/lib/rate-limit";

// GET: List leads for the authenticated user's company
export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get user's company_id from profiles
    const { data: profile } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .single();

    if (!profile?.company_id) {
      return NextResponse.json(
        { error: "No company associated with user" },
        { status: 400 }
      );
    }

    const { data: leads, error } = await supabase
      .from("leads")
      .select("*")
      .eq("company_id", profile.company_id)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: "Failed to load leads" },
        { status: 500 }
      );
    }

    return NextResponse.json(leads ?? []);
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST: Create a new lead (no auth — used by widget on first real user message)
export async function POST(request: Request) {
  try {
    const { limited } = await rateLimitAsync("leads", getIp(request), 20, 60 * 60 * 1000);
    if (limited) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { company_id, channel } = body;

    if (!company_id) {
      return NextResponse.json(
        { error: "company_id is required" },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("id, name, ai_name, ai_greeting")
      .eq("id", company_id)
      .single();

    if (companyError || !company) {
      return NextResponse.json(
        { error: "Company not found" },
        { status: 404 }
      );
    }

    const { data: lead, error } = await supabase
      .from("leads")
      .insert({
        company_id,
        channel: channel || "chat",
        status: "new",
      })
      .select()
      .single();

    if (error) {
      console.error("Failed to create lead:", error);
      return NextResponse.json(
        { error: "Failed to create lead" },
        { status: 500 }
      );
    }

    const aiName = company.ai_name || "Alex";
    const greeting = (company.ai_greeting || `Hi, this is ${aiName} with ${company.name}! How can I help you today?`)
      .replace(/\{ai_name\}/g, aiName)
      .replace(/\{company_name\}/g, company.name);

    await supabase.from("messages").insert({
      lead_id: lead.id,
      company_id,
      role: "assistant",
      content: greeting,
      channel: channel || "chat",
    });

    return NextResponse.json(lead, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
