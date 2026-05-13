import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendReminderSms } from "@/lib/twilio";
import { syncVisitToCalendar } from "@/lib/google-calendar";

const INTERVAL_DAYS: Record<string, number> = {
  monthly: 30,
  quarterly: 90,
  semi_annual: 180,
  annual: 365,
};

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  let created = 0;
  let reminders = 0;
  let errors = 0;

  const sevenDaysOut = new Date();
  sevenDaysOut.setDate(sevenDaysOut.getDate() + 7);
  const cutoff = sevenDaysOut.toISOString().split("T")[0];

  const { data: plans } = await supabase
    .from("service_plans")
    .select(
      "*, customer:customers(id, first_name, last_name, phone, address_line1, address_city, address_state, address_zip, company_id), service:services(name)"
    )
    .eq("status", "active")
    .lte("next_service_date", cutoff);

  for (const plan of plans ?? []) {
    try {
      const customer = Array.isArray(plan.customer)
        ? plan.customer[0]
        : plan.customer;
      if (!customer) continue;

      const { data: existingVisit } = await supabase
        .from("service_visits")
        .select("id")
        .eq("service_plan_id", plan.id)
        .eq("scheduled_date", plan.next_service_date)
        .maybeSingle();

      if (existingVisit) continue;

      const { data: visit } = await supabase.from("service_visits").insert({
        company_id: customer.company_id,
        customer_id: customer.id,
        service_plan_id: plan.id,
        service_id: plan.service_id,
        scheduled_date: plan.next_service_date,
        amount_charged: plan.price,
      }).select("id").single();
      created++;

      if (visit) {
        const serviceName = Array.isArray(plan.service)
          ? plan.service[0]?.name
          : plan.service?.name;
        syncVisitToCalendar(customer.company_id, {
          id: visit.id,
          scheduled_date: plan.next_service_date,
          scheduled_time_slot: plan.preferred_time_slot ?? null,
          customer_name: `${customer.first_name} ${customer.last_name}`,
          service_name: serviceName ?? "Service Visit",
          address: `${customer.address_line1}, ${customer.address_city ?? ""}, ${customer.address_state ?? ""} ${customer.address_zip ?? ""}`,
          assigned_tech: plan.preferred_tech ?? null,
        }).catch((err) => console.error("[generate-visits] Calendar sync failed:", err));
      }

      const days = INTERVAL_DAYS[plan.interval] ?? 30;
      const nextDate = new Date(plan.next_service_date);
      nextDate.setDate(nextDate.getDate() + days);

      await supabase
        .from("service_plans")
        .update({
          next_service_date: nextDate.toISOString().split("T")[0],
          updated_at: new Date().toISOString(),
        })
        .eq("id", plan.id);

      const visitDate = new Date(plan.next_service_date);
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const isTomorrow =
        visitDate.toISOString().split("T")[0] ===
        tomorrow.toISOString().split("T")[0];

      if (isTomorrow && customer.phone) {
        const { data: company } = await supabase
          .from("companies")
          .select("name")
          .eq("id", customer.company_id)
          .single();

        const serviceName = Array.isArray(plan.service)
          ? plan.service[0]?.name
          : plan.service?.name;

        try {
          await sendReminderSms(customer.phone, {
            companyName: company?.name ?? "Your pest control company",
            serviceName: serviceName ?? "pest control",
            scheduledAt: visitDate.toISOString(),
          });
          reminders++;
        } catch (err) {
          console.error("[generate-visits] SMS failed:", err);
        }
      }
    } catch (err) {
      console.error("[generate-visits] Error:", err);
      errors++;
    }
  }

  return NextResponse.json({ ok: true, created, reminders, errors });
}
