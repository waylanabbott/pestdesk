import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { markVisitsGeneratedThrough } from "@/lib/visit-generation";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; planId: string }> }
) {
  const { id: customerId, planId } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data: customer } = await db
      .from("customers")
      .select("id")
      .eq("id", customerId)
      .eq("company_id", auth.companyId)
      .single();
    if (!customer)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const body = await request.json();
    const allowed = [
      "status",
      "interval",
      "price",
      "next_service_date",
      "auto_charge",
    ];

    const updates: Record<string, unknown> = {};
    for (const f of allowed) {
      if (f in body) updates[f] = body[f];
    }
    if (!Object.keys(updates).length)
      return NextResponse.json({ error: "No valid fields" }, { status: 400 });

    updates.updated_at = new Date().toISOString();

    const { data, error } = await db
      .from("service_plans")
      .update(updates)
      .eq("id", planId)
      .eq("customer_id", customerId)
      .select("*, service:services(name)")
      .single();

    if (error)
      return NextResponse.json({ error: "Update failed" }, { status: 500 });

    // The owner changed the schedule on purpose, so generation starts again
    // from the new date instead of skipping cycles it had already settled.
    if ("next_service_date" in body || "interval" in body) {
      await markVisitsGeneratedThrough(db, planId, null);
    }

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
