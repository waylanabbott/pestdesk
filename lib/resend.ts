import { Resend } from "resend";

let _resend: Resend | null = null;
function getResend() {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY);
  return _resend;
}

const FROM_ADDRESS = "PestDesk <onboarding@resend.dev>";

export async function sendBookingConfirmation(
  lead: {
    homeowner_name: string;
    homeowner_email: string;
    address: string;
  },
  appointment: {
    scheduled_at: string;
    duration_minutes: number;
    service_name: string;
  },
  company: { name: string; phone: string | null }
) {
  const date = new Date(appointment.scheduled_at);
  const formattedDate = date.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const formattedTime = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const endTime = new Date(
    date.getTime() + appointment.duration_minutes * 60 * 1000
  );
  const formattedEndTime = endTime.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #1a1a1a;">
      <h2 style="color: #16a34a;">Appointment Confirmed</h2>
      <p>Hi ${escapeHtml(lead.homeowner_name)},</p>
      <p>Your appointment with <strong>${escapeHtml(company.name)}</strong> has been confirmed.</p>
      <div style="background: #f4f4f5; border-radius: 8px; padding: 16px 20px; margin: 20px 0;">
        <p style="margin: 4px 0;"><strong>Service:</strong> ${escapeHtml(appointment.service_name)}</p>
        <p style="margin: 4px 0;"><strong>Date:</strong> ${formattedDate}</p>
        <p style="margin: 4px 0;"><strong>Time:</strong> ${formattedTime} – ${formattedEndTime}</p>
        <p style="margin: 4px 0;"><strong>Address:</strong> ${escapeHtml(lead.address)}</p>
      </div>
      ${company.phone ? `<p>Need to reschedule? Call ${escapeHtml(company.name)} at <a href="tel:${escapeHtml(company.phone)}">${escapeHtml(company.phone)}</a>.</p>` : ""}
      <p style="color: #71717a; font-size: 13px; margin-top: 32px;">Sent by PestDesk on behalf of ${escapeHtml(company.name)}</p>
    </div>
  `;

  try {
    await getResend().emails.send({
      from: FROM_ADDRESS,
      to: lead.homeowner_email,
      subject: `Appointment confirmed — ${appointment.service_name} on ${formattedDate}`,
      html,
    });
  } catch (err) {
    console.error("[resend] Failed to send booking confirmation:", err);
  }
}

export async function sendRepHandoff(
  company: {
    name: string;
    email: string;
    phone: string | null;
  },
  lead: {
    homeowner_name: string | null;
    homeowner_phone: string | null;
    address: string | null;
    pest_type: string | null;
    severity: string | null;
    quoted_price: number | null;
    preferred_date: string | null;
    preferred_time_slot: string | null;
    summary: string | null;
  }
) {
  const name = lead.homeowner_name ?? "Unknown";

  const detailRows = [
    lead.homeowner_name ? `<strong>Name:</strong> ${escapeHtml(lead.homeowner_name)}` : null,
    lead.homeowner_phone ? `<strong>Phone:</strong> <a href="tel:${escapeHtml(lead.homeowner_phone)}">${escapeHtml(lead.homeowner_phone)}</a>` : null,
    lead.address ? `<strong>Address:</strong> ${escapeHtml(lead.address)}` : null,
    lead.pest_type ? `<strong>Pest:</strong> ${escapeHtml(lead.pest_type)}` : null,
    lead.severity ? `<strong>Severity:</strong> ${escapeHtml(lead.severity)}` : null,
    lead.quoted_price !== null ? `<strong>Quoted price:</strong> $${lead.quoted_price.toFixed(2)}` : null,
    lead.preferred_date ? `<strong>Preferred date:</strong> ${escapeHtml(lead.preferred_date)}` : null,
    lead.preferred_time_slot ? `<strong>Preferred time:</strong> ${escapeHtml(lead.preferred_time_slot)}` : null,
  ].filter(Boolean);

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #1a1a1a;">
      <h2 style="color: #2563eb;">New Qualified Lead</h2>
      <p>Your AI receptionist just qualified a new lead. Here's what was collected:</p>
      <div style="background: #f4f4f5; border-radius: 8px; padding: 16px 20px; margin: 20px 0;">
        ${detailRows.map((r) => `<p style="margin: 4px 0;">${r}</p>`).join("\n        ")}
      </div>
      ${lead.summary ? `<div style="margin: 20px 0;"><strong>Conversation summary:</strong><p style="white-space: pre-wrap; color: #3f3f46;">${escapeHtml(lead.summary)}</p></div>` : ""}
      <p>Follow up quickly — warm leads convert best within the first hour.</p>
      <p style="color: #71717a; font-size: 13px; margin-top: 32px;">Sent by PestDesk AI</p>
    </div>
  `;

  try {
    await getResend().emails.send({
      from: FROM_ADDRESS,
      to: company.email,
      subject: `New qualified lead — ${name}`,
      html,
    });
  } catch (err) {
    console.error("[resend] Failed to send rep handoff email:", err);
  }
}

export async function sendCalendarReconnectNotice(company: {
  name: string;
  email: string;
}) {
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #1a1a1a;">
      <h2 style="color: #dc2626;">Google Calendar Disconnected</h2>
      <p>Hi ${escapeHtml(company.name)},</p>
      <p>Your Google Calendar connection has expired. Your AI receptionist can still chat with leads, but <strong>won't be able to check availability or book appointments</strong> until you reconnect.</p>
      <p>Log in to your PestDesk dashboard to reconnect your calendar.</p>
      <p style="color: #71717a; font-size: 13px; margin-top: 32px;">Sent by PestDesk AI</p>
    </div>
  `;

  try {
    await getResend().emails.send({
      from: FROM_ADDRESS,
      to: company.email,
      subject: "Action needed: Reconnect your Google Calendar",
      html,
    });
  } catch (err) {
    console.error("[resend] Failed to send calendar reconnect notice:", err);
  }
}

/** Escape HTML special characters to prevent XSS in email bodies */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
