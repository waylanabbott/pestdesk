import twilio from "twilio";
import { createServiceClient } from "./supabase/server";
import { sendRepHandoff } from "./resend";

let _client: twilio.Twilio | null = null;
function getClient() {
  if (!_client) {
    _client = twilio(
      process.env.TWILIO_ACCOUNT_SID!,
      process.env.TWILIO_AUTH_TOKEN!
    );
  }
  return _client;
}

function getFromNumber(): string {
  return process.env.TWILIO_PHONE_NUMBER!;
}

// ---------------------------------------------------------------------------
// TwiML generation
// ---------------------------------------------------------------------------

export function generateInboundTwiml(
  companyName: string,
  streamUrl: string,
  companyId: string,
  dtmfActionUrl: string,
  callerPhone?: string | null,
  companyPhone?: string | null
): string {
  const callerParam = callerPhone
    ? `\n      <Parameter name="caller_phone" value="${escapeXml(callerPhone)}" />`
    : "";
  const fallback = companyPhone
    ? `\n  <Say voice="Polly.Joanna">Please hold while I connect you with a team member.</Say>\n  <Dial>${escapeXml(companyPhone)}</Dial>\n  <Say voice="Polly.Joanna">We were unable to connect your call. Please try again later. Goodbye.</Say>`
    : `\n  <Say voice="Polly.Joanna">We're sorry, we seem to be having trouble. Please call back shortly. Goodbye.</Say>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <Stream url="${escapeXml(streamUrl)}">
      <Parameter name="company_id" value="${escapeXml(companyId)}" />${callerParam}
    </Stream>
  </Connect>${fallback}
</Response>`;
}

export function generateTransferTwiml(companyPhone: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">Please hold while I connect you with a representative.</Say>
  <Dial>${escapeXml(companyPhone)}</Dial>
  <Say voice="Polly.Joanna">We were unable to connect your call. Please try again later. Goodbye.</Say>
</Response>`;
}

export function generateFallbackTwiml(companyName: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">Thank you for calling ${escapeXml(companyName)}. We are experiencing technical difficulties. Please call back later or leave a message on our website. Goodbye.</Say>
</Response>`;
}

// ---------------------------------------------------------------------------
// Call management (warm transfer)
// ---------------------------------------------------------------------------

export async function transferCall(
  callSid: string,
  companyPhone: string
): Promise<boolean> {
  try {
    await getClient().calls(callSid).update({
      twiml: generateTransferTwiml(companyPhone),
    });
    return true;
  } catch (err) {
    console.error("[twilio] Failed to transfer call:", err);
    return false;
  }
}

// ---------------------------------------------------------------------------
// SMS sending
// ---------------------------------------------------------------------------

export async function sendSms(
  to: string,
  body: string
): Promise<string | null> {
  try {
    const message = await getClient().messages.create({
      body,
      from: getFromNumber(),
      to,
    });
    return message.sid;
  } catch (err) {
    console.error("[twilio] Failed to send SMS:", err);
    return null;
  }
}

export async function sendBookingConfirmationSms(
  to: string,
  details: {
    companyName: string;
    serviceName: string;
    scheduledAt: string;
    address: string;
  }
): Promise<string | null> {
  const date = new Date(details.scheduledAt);
  const formatted = date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  const body =
    `${details.companyName}: Your ${details.serviceName} appointment is confirmed for ${formatted} at ${time}. ` +
    `Address: ${details.address}. Reply STOP to opt out.`;

  return sendSms(to, body);
}

export async function sendReminderSms(
  to: string,
  details: {
    companyName: string;
    serviceName: string;
    scheduledAt: string;
  }
): Promise<string | null> {
  const date = new Date(details.scheduledAt);
  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  const body =
    `Reminder from ${details.companyName}: Your ${details.serviceName} appointment is tomorrow at ${time}. ` +
    `Reply HELP if you need to reschedule. Reply STOP to opt out.`;

  return sendSms(to, body);
}

export async function sendHandoffSms(
  to: string,
  companyName: string
): Promise<string | null> {
  const body =
    `${companyName}: A team member will be reaching out to you shortly. ` +
    `If you need immediate help, please call us directly. Reply STOP to opt out.`;

  return sendSms(to, body);
}

// ---------------------------------------------------------------------------
// SMS reminder cron logic
// ---------------------------------------------------------------------------

export async function processUpcomingReminders(): Promise<{
  sent: number;
  errors: number;
}> {
  const supabase = createServiceClient();

  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const windowStart = new Date(tomorrow.getTime() - 30 * 60 * 1000);
  const windowEnd = new Date(tomorrow.getTime() + 30 * 60 * 1000);

  const { data: appointments, error } = await supabase
    .from("appointments")
    .select(
      "id, scheduled_at, duration_minutes, address, status, sms_reminder_sent, lead_id, company_id, service_id"
    )
    .eq("status", "scheduled")
    .eq("sms_reminder_sent", false)
    .gte("scheduled_at", windowStart.toISOString())
    .lte("scheduled_at", windowEnd.toISOString());

  if (error || !appointments) {
    console.error("[sms-reminders] Failed to fetch appointments:", error);
    return { sent: 0, errors: 0 };
  }

  let sent = 0;
  let errors = 0;

  for (const appt of appointments) {
    const { data: lead } = await supabase
      .from("leads")
      .select("homeowner_phone, homeowner_name")
      .eq("id", appt.lead_id)
      .single();

    if (!lead?.homeowner_phone) continue;

    const { data: company } = await supabase
      .from("companies")
      .select("name")
      .eq("id", appt.company_id)
      .single();

    let serviceName = "pest control";
    if (appt.service_id) {
      const { data: service } = await supabase
        .from("services")
        .select("name")
        .eq("id", appt.service_id)
        .single();
      if (service) serviceName = service.name;
    }

    const sid = await sendReminderSms(lead.homeowner_phone, {
      companyName: company?.name ?? "Your pest control company",
      serviceName,
      scheduledAt: appt.scheduled_at,
    });

    if (sid) {
      await supabase
        .from("appointments")
        .update({
          sms_reminder_sent: true,
          sms_reminder_scheduled_at: new Date().toISOString(),
        })
        .eq("id", appt.id);
      sent++;
    } else {
      errors++;
    }
  }

  return { sent, errors };
}

// ---------------------------------------------------------------------------
// Inbound SMS handler
// ---------------------------------------------------------------------------

export async function handleInboundSms(
  from: string,
  body: string,
  to: string
): Promise<string> {
  const supabase = createServiceClient();

  const { data: company } = await supabase
    .from("companies")
    .select("id, name, email, phone")
    .eq("twilio_phone_number", to)
    .single();

  if (!company) {
    return "We're sorry, this number is not currently active.";
  }

  const normalizedBody = body.trim().toUpperCase();

  if (normalizedBody === "STOP") {
    return "";
  }

  if (normalizedBody === "HELP") {
    return `Need help? Call ${company.name}${company.phone ? ` at ${company.phone}` : ""}. Reply STOP to opt out.`;
  }

  const { data: existingLead } = await supabase
    .from("leads")
    .select("id")
    .eq("company_id", company.id)
    .eq("homeowner_phone", from)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (existingLead) {
    await sendRepHandoff(
      { name: company.name, email: company.email, phone: company.phone },
      {
        homeowner_name: null,
        homeowner_phone: from,
        address: null,
        pest_type: null,
        severity: null,
        quoted_price: null,
        preferred_date: null,
        preferred_time_slot: null,
        summary: `Inbound SMS reply: "${body}"`,
      }
    );
    return `Thanks for your message! A team member from ${company.name} will follow up shortly.`;
  }

  const { data: newLead } = await supabase
    .from("leads")
    .insert({
      company_id: company.id,
      channel: "sms",
      status: "new",
      homeowner_phone: from,
      summary: `Inbound SMS: "${body}"`,
    })
    .select("id")
    .single();

  if (newLead) {
    await supabase.from("messages").insert({
      lead_id: newLead.id,
      company_id: company.id,
      role: "user",
      content: body,
      channel: "sms",
    });
  }

  await sendRepHandoff(
    { name: company.name, email: company.email, phone: company.phone },
    {
      homeowner_name: null,
      homeowner_phone: from,
      address: null,
      pest_type: null,
      severity: null,
      quoted_price: null,
      preferred_date: null,
      preferred_time_slot: null,
      summary: `New inbound SMS lead: "${body}"`,
    }
  );

  return `Thanks for reaching out to ${company.name}! A team member will get back to you shortly.`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
