import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { chat } from "@/lib/anthropic";
import { rateLimitAsync, getIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const { limited } = await rateLimitAsync("chat", getIp(request), 30, 60 * 1000);
    if (limited) {
      return NextResponse.json(
        { error: "Too many messages. Please wait a moment." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { company_id, lead_id, message } = body;

    if (!company_id || !lead_id || !message) {
      return NextResponse.json(
        { error: "Missing required fields: company_id, lead_id, message" },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // Load company — only fields needed for AI prompt context
    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("id, name, phone, email, ai_name, ai_greeting, ai_sign_off, handoff_mode, company_context, service_area, service_pitch, timezone")
      .eq("id", company_id)
      .single();

    if (companyError || !company) {
      return NextResponse.json(
        { error: "Company not found" },
        { status: 404 }
      );
    }

    // Load active services
    const { data: services } = await supabase
      .from("services")
      .select("*")
      .eq("company_id", company_id)
      .eq("active", true);

    // The lead must exist and belong to this company (session storage may
    // hold a stale id, and the id comes from the browser). Otherwise start a
    // new lead here and leave the one that was sent untouched.
    let activeLead = lead_id;
    const { data: leadCheck } = await supabase
      .from("leads")
      .select("id")
      .eq("id", lead_id)
      .eq("company_id", company_id)
      .maybeSingle();

    if (!leadCheck) {
      const { data: newLead, error: leadError } = await supabase
        .from("leads")
        .insert({ company_id, channel: "chat", status: "new" })
        .select("id")
        .single();
      // A chat has nowhere to be saved without its lead, so this one stops.
      if (leadError) console.error("[chat] Creating the lead failed:", leadError);
      if (!newLead) {
        return NextResponse.json(
          { error: "Failed to create lead" },
          { status: 500 }
        );
      }
      activeLead = newLead.id;
    }

    // Load existing conversation messages
    const { data: existingMessages } = await supabase
      .from("messages")
      .select("role, content, created_at")
      .eq("lead_id", activeLead)
      .order("created_at", { ascending: true });

    // Save user message to DB
    const { error: insertError } = await supabase.from("messages").insert({
      lead_id: activeLead,
      company_id,
      role: "user",
      content: message,
      channel: "chat",
    });

    if (insertError) {
      console.error("Failed to save user message:", insertError);
      return NextResponse.json(
        { error: "Failed to save message" },
        { status: 500 }
      );
    }

    // Build full message history including the new user message
    const allMessages = [
      ...(existingMessages ?? []),
      { role: "user" as const, content: message },
    ];

    // Call AI
    const result = await chat(
      company,
      services ?? [],
      allMessages,
      company_id,
      activeLead
    );

    // Save assistant response to DB
    const { error: assistantInsertError } = await supabase
      .from("messages")
      .insert({
        lead_id: activeLead,
        company_id,
        role: "assistant",
        content: result.response,
        channel: "chat",
      });

    if (assistantInsertError) {
      console.error("Failed to save assistant message:", assistantInsertError);
    }

    return NextResponse.json({ response: result.response, lead_id: activeLead });
  } catch (err) {
    console.error("Chat API error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
