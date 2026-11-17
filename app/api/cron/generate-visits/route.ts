import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendReminderSms } from "@/lib/twilio";
import { syncVisitToCalendar } from "@/lib/google-calendar";
import { formatDateStr } from "@/lib/recurrence";
import { generatePlanVisits, GENERATE_HORIZON_DAYS } from "@/lib/visit-generation";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  let reminders = 0;

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + GENERATE_HORIZON_DAYS);

  const { data: plans, error: plansError } = await supabase
    .from("service_plans")
    .select(
      "*, customer:customers(id, first_name, last_name, phone, address_line1, address_city, address_state, address_zip), service:services(name)"
    )
    .eq("status", "active")
    .lte("next_service_date", formatDateStr(cutoff));

  if (plansError) {
    console.error("[generate-visits] Loading plans failed:", plansError);
    return NextResponse.json({ error: "Failed to load plans" }, { status: 500 });
  }

  const generated = await generatePlanVisits(supabase, plans ?? []);
  const created = generated.created.length;
  let errors = generated.errors;

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split("T")[0];

  for (const visit of generated.created) {
    try {
      const plan = visit.plan as (typeof generated.created)[number]["plan"] & {
        customer: unknown;
        service: unknown;
      };
      const customer = (Array.isArray(plan.customer) ? plan.customer[0] : plan.customer) as {
        first_name: string;
        last_name: string;
        phone: string | null;
        address_line1: string;
        address_city: string | null;
        address_state: string | null;
        address_zip: string | null;
      } | null;
      if (!customer) continue;
      const service = (Array.isArray(plan.service) ? plan.service[0] : plan.service) as { name: string } | null;

      try {
        await syncVisitToCalendar(plan.company_id, {
          id: visit.id,
          scheduled_date: visit.scheduled_date,
          scheduled_time_slot: plan.preferred_time_slot ?? null,
          customer_name: `${customer.first_name} ${customer.last_name}`,
          service_name: service?.name ?? "Service Visit",
          address: `${customer.address_line1}, ${customer.address_city ?? ""}, ${customer.address_state ?? ""} ${customer.address_zip ?? ""}`,
          assigned_tech: plan.preferred_tech ?? null,
        });
      } catch (err) {
        console.error("[generate-visits] Calendar sync failed:", err);
      }

      if (visit.scheduled_date === tomorrowStr && customer.phone) {
        const { data: company } = await supabase
          .from("companies")
          .select("name")
          .eq("id", plan.company_id)
          .single();

        try {
          await sendReminderSms(customer.phone, {
            companyName: company?.name ?? "Your pest control company",
            serviceName: service?.name ?? "pest control",
            scheduledAt: new Date(visit.scheduled_date).toISOString(),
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
