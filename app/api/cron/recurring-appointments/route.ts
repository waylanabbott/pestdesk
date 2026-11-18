import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendRecurringScheduledEmail } from "@/lib/resend";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  let created = 0;
  let errors = 0;

  // Find completed recurring appointments that don't have a next one scheduled
  const { data: appointments } = await supabase
    .from("appointments")
    .select(`
      id, company_id, lead_id, service_id, address,
      scheduled_at, duration_minutes, recurring_interval,
      lead:leads(homeowner_name, homeowner_phone)
    `)
    .eq("is_recurring", true)
    .eq("status", "completed")
    .eq("next_scheduled", false);

  for (const appt of appointments ?? []) {
    try {
      if (!appt.recurring_interval) continue;

      const lastDate = new Date(appt.scheduled_at);
      const nextDate = calculateNextDate(lastDate, appt.recurring_interval);

      // Create next appointment
      const { data: newAppt, error: createError } = await supabase
        .from("appointments")
        .insert({
          company_id: appt.company_id,
          lead_id: appt.lead_id,
          service_id: appt.service_id,
          scheduled_at: nextDate.toISOString(),
          duration_minutes: appt.duration_minutes,
          address: appt.address,
          status: "scheduled",
          is_recurring: true,
          recurring_interval: appt.recurring_interval,
          parent_appointment_id: appt.id,
        })
        .select("id")
        .single();

      // Not created: leave the old one unmarked so the next run tries again.
      if (createError || !newAppt) {
        console.error("[recurring-appointments] Next appointment was not created:", {
          appointment_id: appt.id,
          error: createError,
        });
        continue;
      }

      // Mark the old one so we don't schedule again
      const { error: markError } = await supabase
        .from("appointments")
        .update({ next_scheduled: true })
        .eq("id", appt.id);
      if (markError) {
        // Unmarked, the next run would schedule a duplicate.
        console.error("[recurring-appointments] Next appointment created but the old one was not marked:", {
          appointment_id: appt.id,
          next_appointment_id: newAppt.id,
          error: markError,
        });
      }

      // Get company info for notifications
      const { data: company } = await supabase
        .from("companies")
        .select("name, email, phone")
        .eq("id", appt.company_id)
        .single();

      // Get service name
      let serviceName = "pest control";
      if (appt.service_id) {
        const { data: service } = await supabase
          .from("services")
          .select("name")
          .eq("id", appt.service_id)
          .single();
        if (service) serviceName = service.name;
      }

      const formattedDate = nextDate.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      });

      const leadData = appt.lead as unknown as { homeowner_name: string | null; homeowner_phone: string | null }[] | null;
      const lead = leadData?.[0] ?? null;
      const customerName = lead?.homeowner_name ?? "Customer";

      // Email the company
      if (company) {
        await sendRecurringScheduledEmail(
          { name: company.name, email: company.email },
          { customerName, address: appt.address ?? "", serviceName, scheduledDate: formattedDate }
        );
      }

      created++;
    } catch (err) {
      console.error("[recurring-cron] Error processing appointment:", appt.id, err);
      errors++;
    }
  }

  return NextResponse.json({ ok: true, created, errors });
}

function calculateNextDate(lastDate: Date, interval: string): Date {
  const next = new Date(lastDate);
  switch (interval) {
    case "weekly":
      next.setDate(next.getDate() + 7);
      break;
    case "bi_weekly":
      next.setDate(next.getDate() + 14);
      break;
    case "monthly":
      next.setMonth(next.getMonth() + 1);
      break;
    case "bi_monthly":
      next.setMonth(next.getMonth() + 2);
      break;
    case "quarterly":
      next.setMonth(next.getMonth() + 3);
      break;
    case "annually":
      next.setFullYear(next.getFullYear() + 1);
      break;
    default:
      next.setMonth(next.getMonth() + 1);
  }
  return next;
}
