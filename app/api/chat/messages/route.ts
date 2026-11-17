import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { rateLimitAsync, getIp } from "@/lib/rate-limit";

// GET: the earlier chat messages of a widget conversation, so a visitor who
// reloads the page sees what they already said. No auth: the caller must
// know both ids, and the lead must belong to that company.
export async function GET(request: Request) {
  try {
    const { limited } = await rateLimitAsync("chat-history", getIp(request), 30, 60 * 1000);
    if (limited) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get("company_id");
    const leadId = searchParams.get("lead_id");
    if (!companyId || !leadId) {
      return NextResponse.json(
        { error: "company_id and lead_id are required" },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // A malformed id errors here; it gets the same answer as an unknown one.
    const { data: lead, error: leadError } = await supabase
      .from("leads")
      .select("id")
      .eq("id", leadId)
      .eq("company_id", companyId)
      .maybeSingle();
    if (leadError || !lead) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const { data: messages, error } = await supabase
      .from("messages")
      .select("role, content, created_at")
      .eq("lead_id", leadId)
      .eq("company_id", companyId)
      .eq("channel", "chat")
      .order("created_at", { ascending: true });
    if (error) {
      console.error("Failed to load chat messages:", error);
      return NextResponse.json({ error: "Failed to load messages" }, { status: 500 });
    }

    return NextResponse.json({ messages });
  } catch (err) {
    console.error("Chat messages API error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
