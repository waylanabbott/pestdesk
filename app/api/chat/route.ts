import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { chat } from "@/lib/anthropic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { company_id, lead_id, message } = body;

    if (!company_id || !lead_id || !message) {
      return NextResponse.json(
        { error: "Missing required fields: company_id, lead_id, message" },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // Load company
    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("*")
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

    // Load existing conversation messages
    const { data: existingMessages } = await supabase
      .from("messages")
      .select("role, content, created_at")
      .eq("lead_id", lead_id)
      .order("created_at", { ascending: true });

    // Save user message to DB
    const { error: insertError } = await supabase.from("messages").insert({
      lead_id,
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
      lead_id
    );

    // Save assistant response to DB
    const { error: assistantInsertError } = await supabase
      .from("messages")
      .insert({
        lead_id,
        company_id,
        role: "assistant",
        content: result.response,
        channel: "chat",
      });

    if (assistantInsertError) {
      console.error("Failed to save assistant message:", assistantInsertError);
    }

    return NextResponse.json({ response: result.response, lead_id });
  } catch (err) {
    console.error("Chat API error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
