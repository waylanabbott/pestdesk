import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { syncVisitToCalendar } from "@/lib/google-calendar";
import { generatePlanVisits } from "@/lib/visit-generation";

export async function POST() {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data: plans, error: plansError } = await db
      .from("service_plans")
      .select("*, customer:customers(id, first_name, last_name, address_line1, address_city, address_state, address_zip), service:services(name)")
      .eq("company_id", auth.companyId)
      .eq("status", "active");

    if (plansError) {
      console.error("[schedule] Loading plans failed:", plansError);
      return NextResponse.json({ error: "Failed to load plans" }, { status: 500 });
    }

    const { created, errors } = await generatePlanVisits(db, plans ?? []);

    for (const visit of created) {
      const plan = visit.plan as typeof visit.plan & { customer: unknown; service: unknown };
      const c = (Array.isArray(plan.customer) ? plan.customer[0] : plan.customer) as {
        first_name: string;
        last_name: string;
        address_line1: string;
        address_city: string | null;
        address_state: string | null;
        address_zip: string | null;
      } | null;
      if (!c) continue;
      const s = (Array.isArray(plan.service) ? plan.service[0] : plan.service) as { name: string } | null;
      try {
        await syncVisitToCalendar(auth.companyId, {
          id: visit.id,
          scheduled_date: visit.scheduled_date,
          scheduled_time_slot: plan.preferred_time_slot ?? null,
          customer_name: `${c.first_name} ${c.last_name}`,
          service_name: s?.name ?? "Service Visit",
          address: `${c.address_line1}, ${c.address_city ?? ""}, ${c.address_state ?? ""} ${c.address_zip ?? ""}`,
          assigned_tech: plan.preferred_tech ?? null,
        });
      } catch (err) {
        console.error("[schedule] Calendar sync failed:", err);
      }
    }

    if (errors > 0) {
      return NextResponse.json(
        { error: `${errors} visit${errors === 1 ? "" : "s"} could not be created`, generated: created.length },
        { status: 500 }
      );
    }
    return NextResponse.json({ generated: created.length });
  } catch (err) {
    console.error("[schedule] Generate failed:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
