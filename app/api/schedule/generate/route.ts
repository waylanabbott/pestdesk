import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { calculateNextServiceDate, formatDateStr } from "@/lib/scheduling";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: company } = await supabase
      .from("companies")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!company)
      return NextResponse.json({ error: "No company" }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    const weeksAhead = body.weeks ?? 8;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() + weeksAhead * 7);
    const cutoffStr = formatDateStr(cutoff);
    const todayStr = formatDateStr(new Date());

    const { data: plans } = await supabase
      .from("service_plans")
      .select("*, customer:customers(id, first_name, last_name)")
      .eq("company_id", company.id)
      .eq("status", "active");

    if (!plans || plans.length === 0)
      return NextResponse.json({ generated: 0 });

    const { data: existingVisits } = await supabase
      .from("service_visits")
      .select("service_plan_id, scheduled_date")
      .eq("company_id", company.id)
      .in("status", ["scheduled", "en_route", "in_progress"])
      .gte("scheduled_date", todayStr);

    const existingSet = new Set(
      (existingVisits ?? []).map(
        (v) => `${v.service_plan_id}__${v.scheduled_date}`
      )
    );

    let generated = 0;

    for (const plan of plans) {
      if (!plan.next_service_date) continue;

      let nextDate = new Date(plan.next_service_date + "T12:00:00");
      let iterations = 0;

      while (formatDateStr(nextDate) <= cutoffStr && iterations < 20) {
        const dateStr = formatDateStr(nextDate);
        const key = `${plan.id}__${dateStr}`;

        if (dateStr >= todayStr && !existingSet.has(key)) {
          await supabase.from("service_visits").insert({
            company_id: company.id,
            customer_id: plan.customer_id,
            service_plan_id: plan.id,
            service_id: plan.service_id,
            assigned_tech: plan.preferred_tech ?? null,
            scheduled_date: dateStr,
            scheduled_time_slot: plan.preferred_time_slot ?? null,
            amount_charged: plan.price,
          });
          existingSet.add(key);
          generated++;
        }

        nextDate = calculateNextServiceDate(plan, nextDate);
        iterations++;
      }
    }

    return NextResponse.json({ generated });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
