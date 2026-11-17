import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

const PLAN_VISIT_EXISTS = "This plan already has a visit on that date";

// PATCH: reschedule a visit ({ scheduled_date, scheduled_time_slot }) or
// cancel it ({ status: "cancelled" }). Only a visit that is still scheduled
// can be changed.
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; visitId: string }> }
) {
  const { id: customerId, visitId } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();
    const body = await request.json();

    const { data: visit } = await db
      .from("service_visits")
      .select("id, status, service_plan_id, scheduled_date")
      .eq("id", visitId)
      .eq("customer_id", customerId)
      .eq("company_id", auth.companyId)
      .maybeSingle();

    if (!visit) return NextResponse.json({ error: "Visit not found" }, { status: 404 });
    if (visit.status !== "scheduled") {
      return NextResponse.json(
        { error: `A ${visit.status.replace("_", " ")} visit cannot be changed` },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (body.status === "cancelled") {
      updates.status = "cancelled";
    } else if (typeof body.scheduled_date === "string") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(body.scheduled_date)) {
        return NextResponse.json({ error: "Choose a valid date" }, { status: 400 });
      }

      // Same rule as generated visits: one visit per plan per date.
      if (visit.service_plan_id && body.scheduled_date !== visit.scheduled_date) {
        const { data: clash, error: clashError } = await db
          .from("service_visits")
          .select("id")
          .eq("service_plan_id", visit.service_plan_id)
          .eq("scheduled_date", body.scheduled_date)
          .neq("id", visitId)
          .limit(1);
        if (clashError) {
          console.error("[visit-update] Checking the new date failed:", clashError);
          return NextResponse.json({ error: "Could not reschedule the visit" }, { status: 500 });
        }
        if (clash.length > 0) return NextResponse.json({ error: PLAN_VISIT_EXISTS }, { status: 409 });
      }

      updates.scheduled_date = body.scheduled_date;
      if ("scheduled_time_slot" in body) updates.scheduled_time_slot = body.scheduled_time_slot || null;
    } else {
      return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
    }

    const { data: updated, error } = await db
      .from("service_visits")
      .update(updates)
      .eq("id", visitId)
      .eq("status", "scheduled")
      .select("*, service:services(name)")
      .maybeSingle();

    if (error?.code === "23505") {
      return NextResponse.json({ error: PLAN_VISIT_EXISTS }, { status: 409 });
    }
    if (error || !updated) {
      console.error("[visit-update] Update failed:", error);
      return NextResponse.json({ error: "Could not update the visit" }, { status: 500 });
    }

    return NextResponse.json(updated);
  } catch (err) {
    console.error("[visit-update] Error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
