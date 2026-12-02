import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { bookSlot } from "@/lib/google-calendar";
import { sendSms } from "@/lib/twilio";
import { Resend } from "resend";

let _resend: Resend | null = null;
function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  if (!_resend) _resend = new Resend(key);
  return _resend;
}

const INTERVAL_DAYS: Record<string, number> = {
  monthly: 30,
  quarterly: 90,
  semi_annual: 180,
  annual: 365,
};

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const serviceSupabase = createServiceClient();

  // Load appointment — verify it belongs to user's company
  const { data: appointment, error: apptError } = await serviceSupabase
    .from("appointments")
    .select("*")
    .eq("id", id)
    .eq("company_id", auth.companyId)
    .single();

  if (apptError || !appointment) {
    return NextResponse.json(
      { error: "Appointment not found" },
      { status: 404 }
    );
  }

  // Mark as completed
  const { error: completeError } = await serviceSupabase
    .from("appointments")
    .update({ status: "completed" })
    .eq("id", id);
  if (completeError) {
    console.error("[appointment-complete] Update failed:", completeError);
    return NextResponse.json({ error: "Could not complete the appointment" }, { status: 500 });
  }

  let nextAppointment = null;

  // Handle recurring auto-scheduling
  if (appointment.is_recurring && appointment.recurring_interval) {
    const daysToAdd = INTERVAL_DAYS[appointment.recurring_interval];
    if (!daysToAdd) {
      return NextResponse.json({
        ok: true,
        completed: true,
        next_appointment: null,
        message: "Appointment completed. Unknown recurring interval.",
      });
    }

    const originalDate = new Date(appointment.scheduled_at);
    const nextDate = new Date(
      originalDate.getTime() + daysToAdd * 24 * 60 * 60 * 1000
    );

    // Load company for calendar + notifications
    const { data: company } = await serviceSupabase
      .from("companies")
      .select("id, name, email, phone, calendar_provider, google_calendar_token, timezone")
      .eq("id", appointment.company_id)
      .single();

    // Load lead for customer info
    const { data: lead } = await serviceSupabase
      .from("leads")
      .select("homeowner_name, homeowner_phone, homeowner_email, address")
      .eq("id", appointment.lead_id)
      .single();

    // Load service name
    let serviceName = "pest control";
    if (appointment.service_id) {
      const { data: service } = await serviceSupabase
        .from("services")
        .select("name")
        .eq("id", appointment.service_id)
        .single();
      if (service) serviceName = service.name;
    }

    // Try to book on Google Calendar
    let calendarEventId: string | null = null;
    if (company?.calendar_provider === "google" && company.google_calendar_token) {
      const tz = (company as Record<string, unknown>).timezone as string || "America/Los_Angeles";
      const fmt = (d: Date) => {
        const parts = new Intl.DateTimeFormat("en-CA", {
          timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
          hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
        }).formatToParts(d);
        const g = (t: string) => parts.find(p => p.type === t)?.value ?? "00";
        return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}:${g("second")}`;
      };
      const endDate = new Date(nextDate.getTime() + appointment.duration_minutes * 60 * 1000);

      calendarEventId = await bookSlot(
        company.id,
        { start: fmt(nextDate), end: fmt(endDate) },
        {
          name: lead?.homeowner_name || "Customer",
          phone: lead?.homeowner_phone || undefined,
          address: lead?.address || appointment.address,
          service: serviceName,
        }
      );
    }

    // Create the next appointment
    const { data: newAppt, error: nextError } = await serviceSupabase
      .from("appointments")
      .insert({
        lead_id: appointment.lead_id,
        company_id: appointment.company_id,
        service_id: appointment.service_id,
        scheduled_at: nextDate.toISOString(),
        duration_minutes: appointment.duration_minutes,
        address: appointment.address,
        calendar_event_id: calendarEventId,
        status: "scheduled",
        is_recurring: true,
        recurring_interval: appointment.recurring_interval,
        parent_appointment_id: appointment.id,
        auto_scheduled: true,
      })
      .select("id, scheduled_at")
      .single();

    if (nextError || !newAppt) {
      console.error("[appointment-complete] Next recurring appointment was not created:", {
        appointment_id: id,
        calendar_event_id: calendarEventId,
        error: nextError,
      });
      return NextResponse.json(
        {
          error: "The appointment was completed, but the next recurring appointment could not be scheduled. Schedule it by hand.",
          completed: true,
        },
        { status: 500 }
      );
    }

    nextAppointment = newAppt;

    const formattedDate = nextDate.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });

    // Email the company
    const resend = getResend();
    if (resend && company?.email) {
      const customerName = lead?.homeowner_name || "Customer";
      const address = lead?.address || appointment.address;

      try {
        await resend.emails.send({
          from: "PestDesk <onboarding@resend.dev>",
          to: company.email,
          subject: `Recurring appointment auto-scheduled: ${customerName}`,
          html: `
            <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto;">
              <h2 style="color: #16a34a;">Recurring Appointment Scheduled</h2>
              <p>A recurring ${serviceName} appointment has been automatically scheduled:</p>
              <div style="background: #f4f4f5; border-radius: 8px; padding: 16px 20px; margin: 20px 0;">
                <p style="margin: 4px 0;"><strong>Customer:</strong> ${customerName}</p>
                <p style="margin: 4px 0;"><strong>Address:</strong> ${address}</p>
                <p style="margin: 4px 0;"><strong>Date:</strong> ${formattedDate}</p>
                <p style="margin: 4px 0;"><strong>Service:</strong> ${serviceName}</p>
                <p style="margin: 4px 0;"><strong>Interval:</strong> ${appointment.recurring_interval.replace("_", "-")}</p>
              </div>
              <p><a href="${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/leads/${appointment.lead_id}">View in dashboard</a></p>
              <p style="color: #71717a; font-size: 13px; margin-top: 32px;">Sent by PestDesk AI</p>
            </div>
          `,
        });
      } catch (err) {
        console.error("[recurring] Failed to send company email:", err);
      }
    }

    // SMS the homeowner
    try {
      if (lead?.homeowner_phone && company) {
        const smsBody =
          `Hi ${lead.homeowner_name || "there"}, your next ${serviceName} appointment ` +
          `with ${company.name} has been scheduled for ${formattedDate}. ` +
          `Reply STOP to opt out.`;

        await sendSms(lead.homeowner_phone, smsBody, appointment.company_id);
      }
    } catch (err) {
      console.error("[recurring] Failed to send SMS:", err);
    }
  }

  return NextResponse.json({
    ok: true,
    completed: true,
    next_appointment: nextAppointment,
  });
}
