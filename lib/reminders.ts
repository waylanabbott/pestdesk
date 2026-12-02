import { createServiceClient } from "./supabase/server";
import { dayKey, shiftDay } from "./lead-metrics";
import { findOptedOut, normalizePhone, toE164 } from "./sms-opt-outs";
import { sendSms } from "./twilio";

// The one sender of reminder texts.
//
// Once a day, for every company that has turned reminder texts on, it texts
// each customer who has an appointment or a scheduled visit tomorrow, where
// "tomorrow" is the day after today in the company's timezone.
//
// - At most one text per phone number per company per run. A second
//   appointment or visit for the same number is marked as reminded without
//   another text.
// - A number that replied STOP is never texted.
// - dryRun returns exactly who would be texted and what the text says, and
//   sends and saves nothing.

interface ReminderCompany {
  id: string;
  name: string;
  timezone: string | null;
  enabled: boolean;
}

interface Candidate {
  kind: "appointment" | "visit";
  id: string;
  customer: string;
  phone: string | null;
  message: string;
}

export interface CompanyReminderReport {
  company_id: string;
  company_name: string;
  reminders_enabled: boolean;
  tomorrow: string;
  // Dry run: the texts that would go out if the switch is on.
  // Real run: the texts that were sent.
  texts: Array<{ kind: string; id: string; customer: string; phone: string; message: string }>;
  skipped: Array<{ kind: string; id: string; customer: string; reason: string }>;
}

export interface ReminderReport {
  dry_run: boolean;
  sent: number;
  errors: number;
  note?: string;
  companies: CompanyReminderReport[];
}

const MISSING_COLUMN = ["PGRST204", "42703"];

function dayLabel(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function reminderText(company: string, service: string, what: string, day: string, when: string): string {
  return (
    `Reminder from ${company}: your ${service} ${what} is tomorrow, ${dayLabel(day)}${when}. ` +
    `Reply HELP if you need to reschedule. Reply STOP to opt out.`
  );
}

async function loadCompanies(
  supabase: ReturnType<typeof createServiceClient>,
  companyId: string | undefined
): Promise<{ companies: ReminderCompany[]; note?: string }> {
  let query = supabase.from("companies").select("id, name, timezone, sms_reminders_enabled");
  query = companyId ? query.eq("id", companyId) : query.eq("sms_reminders_enabled", true);
  const { data, error } = await query;

  if (!error) {
    return {
      companies: data.map((c) => ({
        id: c.id,
        name: c.name,
        timezone: c.timezone,
        enabled: c.sms_reminders_enabled === true,
      })),
    };
  }
  if (!MISSING_COLUMN.includes(error.code)) {
    throw new Error(`Loading companies for reminders failed: ${error.message}`);
  }

  // Migration 050 has not been run: no company can have reminders on.
  const note = "companies.sms_reminders_enabled does not exist yet (run migration 050); reminders are off for every company";
  if (!companyId) return { companies: [], note };
  const { data: one, error: oneError } = await supabase
    .from("companies")
    .select("id, name, timezone")
    .eq("id", companyId);
  if (oneError) throw new Error(`Loading the company failed: ${oneError.message}`);
  return { companies: one.map((c) => ({ ...c, enabled: false })), note };
}

async function loadCandidates(
  supabase: ReturnType<typeof createServiceClient>,
  company: ReminderCompany,
  tomorrow: string
): Promise<Candidate[]> {
  // Appointments are saved as the company's wall-clock time with no offset
  // (see the booking code in lib/anthropic.ts), so the stored UTC date and
  // time are the local date and time.
  const { data: appointments, error: apptError } = await supabase
    .from("appointments")
    .select("id, scheduled_at, lead:leads(homeowner_name, homeowner_phone), service:services(name)")
    .eq("company_id", company.id)
    .in("status", ["scheduled", "confirmed"])
    .eq("sms_reminder_sent", false)
    .gte("scheduled_at", `${tomorrow}T00:00:00+00:00`)
    .lt("scheduled_at", `${shiftDay(tomorrow, 1)}T00:00:00+00:00`)
    .order("scheduled_at");
  if (apptError) throw new Error(`Loading appointments failed: ${apptError.message}`);

  const { data: visits, error: visitError } = await supabase
    .from("service_visits")
    .select("id, scheduled_time_slot, customer:customers(first_name, last_name, phone), service:services(name)")
    .eq("company_id", company.id)
    .eq("status", "scheduled")
    .eq("scheduled_date", tomorrow)
    .eq("reminder_sent", false)
    .order("scheduled_time_slot");
  if (visitError) throw new Error(`Loading visits failed: ${visitError.message}`);

  const one = <T,>(value: T | T[] | null): T | null => (Array.isArray(value) ? value[0] ?? null : value);

  const fromAppointments: Candidate[] = appointments.map((a) => {
    const lead = one(a.lead as unknown) as { homeowner_name: string | null; homeowner_phone: string | null } | null;
    const service = one(a.service as unknown) as { name: string } | null;
    const time = new Date(a.scheduled_at).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    });
    return {
      kind: "appointment",
      id: a.id,
      customer: lead?.homeowner_name ?? "Unknown",
      phone: lead?.homeowner_phone ?? null,
      message: reminderText(company.name, service?.name ?? "pest control", "appointment", tomorrow, ` at ${time}`),
    };
  });

  const fromVisits: Candidate[] = visits.map((v) => {
    const customer = one(v.customer as unknown) as { first_name: string; last_name: string; phone: string | null } | null;
    const service = one(v.service as unknown) as { name: string } | null;
    return {
      kind: "visit",
      id: v.id,
      customer: customer ? `${customer.first_name} ${customer.last_name}` : "Unknown",
      phone: customer?.phone ?? null,
      message: reminderText(
        company.name,
        service?.name ?? "pest control",
        "visit",
        tomorrow,
        v.scheduled_time_slot ? `, ${v.scheduled_time_slot}` : ""
      ),
    };
  });

  // Appointments first: when one number has both, the appointment's text wins.
  return [...fromAppointments, ...fromVisits];
}

async function markReminded(
  supabase: ReturnType<typeof createServiceClient>,
  candidate: Candidate
): Promise<void> {
  const { error } =
    candidate.kind === "appointment"
      ? await supabase
          .from("appointments")
          .update({ sms_reminder_sent: true, sms_reminder_scheduled_at: new Date().toISOString() })
          .eq("id", candidate.id)
      : await supabase.from("service_visits").update({ reminder_sent: true }).eq("id", candidate.id);
  if (error) {
    console.error("[reminders] Marking a reminder as sent failed:", { kind: candidate.kind, id: candidate.id, error });
  }
}

export async function runReminders(options: {
  dryRun: boolean;
  companyId?: string;
}): Promise<ReminderReport> {
  const supabase = createServiceClient();
  const { companies, note } = await loadCompanies(supabase, options.companyId);
  const report: ReminderReport = { dry_run: options.dryRun, sent: 0, errors: 0, note, companies: [] };

  for (const company of companies) {
    const tomorrow = shiftDay(dayKey(new Date(), company.timezone), 1);
    const entry: CompanyReminderReport = {
      company_id: company.id,
      company_name: company.name,
      reminders_enabled: company.enabled,
      tomorrow,
      texts: [],
      skipped: [],
    };
    report.companies.push(entry);

    const candidates = await loadCandidates(supabase, company, tomorrow);
    const optedOut = await findOptedOut(
      supabase,
      candidates.flatMap((c) => (c.phone ? [c.phone] : []))
    );
    const textedToday = new Set<string>();

    for (const candidate of candidates) {
      const skip = (reason: string) =>
        entry.skipped.push({ kind: candidate.kind, id: candidate.id, customer: candidate.customer, reason });
      const phone = candidate.phone ? normalizePhone(candidate.phone) : "";

      if (!phone) {
        skip("no phone number");
        continue;
      }
      if (optedOut.has(phone)) {
        skip("replied STOP");
        continue;
      }
      if (textedToday.has(phone)) {
        skip("this number already gets a reminder today");
        // Reminded by the first text, so do not pick it up on a later run.
        if (!options.dryRun && company.enabled) await markReminded(supabase, candidate);
        continue;
      }
      textedToday.add(phone);

      const text = {
        kind: candidate.kind,
        id: candidate.id,
        customer: candidate.customer,
        phone: toE164(candidate.phone as string),
        message: candidate.message,
      };

      if (options.dryRun) {
        entry.texts.push(text);
        continue;
      }
      // A real run only texts for companies that turned reminders on.
      if (!company.enabled) {
        skip("reminder texts are off for this company");
        continue;
      }

      const sid = await sendSms(text.phone, text.message, company.id);
      if (sid) {
        await markReminded(supabase, candidate);
        entry.texts.push(text);
        report.sent++;
      } else {
        skip("the text could not be sent");
        report.errors++;
      }
    }
  }

  return report;
}
