import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const { company_id } = await request.json();
    if (!company_id) {
      return NextResponse.json({ error: "company_id required" }, { status: 400 });
    }

    const supabase = createServiceClient();
    // Counting a view must never break the widget: log and carry on.
    const { error } = await supabase.from("widget_impressions").insert({ company_id });
    if (error) console.error("[widget-impression] Insert failed:", error);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
