import { getCompanyForDashboard } from "@/lib/admin";
import { ScheduleClient } from "@/components/schedule/schedule-client";
import { calculateNextServiceDate, formatDateStr } from "@/lib/scheduling";

async function autoGenerateVisits(
  supabase: Awaited<ReturnType<typeof getCompanyForDashboard>>["supabase"],
  companyId: string
) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + 56);
  const cutoffStr = formatDateStr(cutoff);
  const todayStr = formatDateStr(new Date());

  const { data: plans } = await supabase
    .from("service_plans")
    .select("*")
    .eq("company_id", companyId)
    .eq("status", "active");

  if (!plans || plans.length === 0) return;

  const { data: existing } = await supabase
    .from("service_visits")
    .select("service_plan_id, scheduled_date")
    .eq("company_id", companyId)
    .in("status", ["scheduled", "en_route", "in_progress"])
    .gte("scheduled_date", todayStr);

  const existingSet = new Set(
    (existing ?? []).map((v) => `${v.service_plan_id}__${v.scheduled_date}`)
  );

  for (const plan of plans) {
    if (!plan.next_service_date) continue;
    let nextDate = new Date(plan.next_service_date + "T12:00:00");
    let iterations = 0;

    while (formatDateStr(nextDate) <= cutoffStr && iterations < 20) {
      const dateStr = formatDateStr(nextDate);
      const key = `${plan.id}__${dateStr}`;
      if (dateStr >= todayStr && !existingSet.has(key)) {
        await supabase.from("service_visits").insert({
          company_id: companyId,
          customer_id: plan.customer_id,
          service_plan_id: plan.id,
          service_id: plan.service_id,
          assigned_tech: plan.preferred_tech ?? null,
          scheduled_date: dateStr,
          scheduled_time_slot: plan.preferred_time_slot ?? null,
          amount_charged: plan.price,
        });
        existingSet.add(key);
      }
      nextDate = calculateNextServiceDate(plan, nextDate);
      iterations++;
    }
  }
}

export default async function SchedulePage() {
  const { supabase, company } = await getCompanyForDashboard();

  await autoGenerateVisits(supabase, company.id);

  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 13);

  const { data: visits } = await supabase
    .from("service_visits")
    .select(
      `*, customer:customers(id, first_name, last_name, address_line1, address_city, phone), service:services(name)`
    )
    .eq("company_id", company.id)
    .gte("scheduled_date", startOfWeek.toISOString().split("T")[0])
    .lte("scheduled_date", endOfWeek.toISOString().split("T")[0])
    .order("scheduled_date")
    .order("scheduled_time_slot");

  const { data: customers } = await supabase
    .from("customers")
    .select("id, first_name, last_name")
    .eq("company_id", company.id)
    .eq("status", "active")
    .order("last_name");

  const [{ data: services }, { data: technicians }] = await Promise.all([
    supabase
      .from("services")
      .select("id, name")
      .eq("company_id", company.id)
      .eq("active", true),
    supabase
      .from("technicians")
      .select("id, name, color")
      .eq("company_id", company.id)
      .eq("active", true)
      .order("name"),
  ]);

  return (
    <ScheduleClient
      visits={visits ?? []}
      customers={customers ?? []}
      services={services ?? []}
      technicians={technicians ?? []}
      companyId={company.id}
    />
  );
}
