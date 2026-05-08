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

// ---------------------------------------------------------------------------
// Onboarding sequence
// ---------------------------------------------------------------------------

export async function sendWelcomeEmail(company: { name: string; email: string }) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://pestdesk.vercel.app";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #1a1a1a;">
      <h2 style="color: #2563eb;">Welcome to PestDesk!</h2>
      <p>Hi ${escapeHtml(company.name)},</p>
      <p>Thanks for signing up. You're a few steps away from having an AI receptionist that captures leads, qualifies customers, and books appointments — 24/7.</p>
      <h3>Here's what happens next:</h3>
      <ol>
        <li><strong>Set up your AI persona</strong> — give it a name, greeting, and profile picture</li>
        <li><strong>Add your services and pricing</strong> — so the AI can quote accurately</li>
        <li><strong>Connect your calendar</strong> — for automatic appointment booking</li>
        <li><strong>Install the widget</strong> — one line of code on your site</li>
      </ol>
      <p style="margin: 24px 0;">
        <a href="${appUrl}/setup" style="background: #2563eb; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600;">Complete Setup</a>
      </p>
      <p>Your 14-day free trial starts now. No credit card needed.</p>
      <p style="color: #71717a; font-size: 13px; margin-top: 32px;">— The PestDesk Team</p>
    </div>
  `;

  try {
    await getResend().emails.send({
      from: FROM_ADDRESS,
      to: company.email,
      subject: "Welcome to PestDesk — let's get you set up",
      html,
    });
  } catch (err) {
    console.error("[resend] Failed to send welcome email:", err);
  }
}

export async function sendOnboardingReminder(company: { name: string; email: string }) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://pestdesk.vercel.app";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #1a1a1a;">
      <h2 style="color: #2563eb;">You're one step away</h2>
      <p>Hi ${escapeHtml(company.name)},</p>
      <p>You signed up for PestDesk but haven't finished setting up yet. Once you do, your AI receptionist will start capturing leads automatically.</p>
      <p>Here's what you might still need to do:</p>
      <ul>
        <li>Name your AI receptionist and set a greeting</li>
        <li>Add your pest control services and pricing</li>
        <li>Connect your Google Calendar</li>
        <li>Copy the widget code onto your website</li>
      </ul>
      <p style="margin: 24px 0;">
        <a href="${appUrl}/setup" style="background: #2563eb; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600;">Finish Setup</a>
      </p>
      <p>It takes about 5 minutes. Your free trial is ticking!</p>
      <p style="color: #71717a; font-size: 13px; margin-top: 32px;">— The PestDesk Team</p>
    </div>
  `;

  try {
    await getResend().emails.send({
      from: FROM_ADDRESS,
      to: company.email,
      subject: "You're one step away from capturing leads on autopilot",
      html,
    });
  } catch (err) {
    console.error("[resend] Failed to send onboarding reminder:", err);
  }
}

export async function sendGoLiveEmail(company: { name: string; email: string }) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://pestdesk.vercel.app";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #1a1a1a;">
      <h2 style="color: #16a34a;">PestDesk is live on your site!</h2>
      <p>Hi ${escapeHtml(company.name)},</p>
      <p>Your AI receptionist is set up and ready to go. Here's what to expect:</p>
      <ul>
        <li><strong>New leads</strong> will appear on your <a href="${appUrl}/dashboard">Dashboard</a> as customers chat with your widget</li>
        <li>Check <a href="${appUrl}/analytics">Analytics</a> to see conversion rates and lead volume</li>
        <li>Test it yourself — visit your site and start a chat to see how it handles a conversation</li>
      </ul>
      <p><strong>Pro tip:</strong> Try chatting as if you're a customer with a spider problem. See how the AI qualifies the lead, quotes a price, and offers to book an appointment.</p>
      <p style="color: #71717a; font-size: 13px; margin-top: 32px;">— The PestDesk Team</p>
    </div>
  `;

  try {
    await getResend().emails.send({
      from: FROM_ADDRESS,
      to: company.email,
      subject: "PestDesk is live on your site — here's what to watch for",
      html,
    });
  } catch (err) {
    console.error("[resend] Failed to send go-live email:", err);
  }
}

export async function sendRecurringScheduledEmail(
  company: { name: string; email: string },
  details: { customerName: string; address: string; serviceName: string; scheduledDate: string }
) {
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #1a1a1a;">
      <h2 style="color: #2563eb;">Recurring Appointment Scheduled</h2>
      <p>Hi ${escapeHtml(company.name)},</p>
      <p>A recurring appointment has been automatically scheduled:</p>
      <div style="background: #f4f4f5; border-radius: 8px; padding: 16px 20px; margin: 20px 0;">
        <p style="margin: 4px 0;"><strong>Customer:</strong> ${escapeHtml(details.customerName)}</p>
        <p style="margin: 4px 0;"><strong>Service:</strong> ${escapeHtml(details.serviceName)}</p>
        <p style="margin: 4px 0;"><strong>Address:</strong> ${escapeHtml(details.address)}</p>
        <p style="margin: 4px 0;"><strong>Date:</strong> ${escapeHtml(details.scheduledDate)}</p>
      </div>
      <p>This was auto-scheduled based on the recurring interval. You can modify it from your dashboard.</p>
      <p style="color: #71717a; font-size: 13px; margin-top: 32px;">Sent by PestDesk AI</p>
    </div>
  `;

  try {
    await getResend().emails.send({
      from: FROM_ADDRESS,
      to: company.email,
      subject: `Recurring appointment auto-scheduled for ${details.customerName}`,
      html,
    });
  } catch (err) {
    console.error("[resend] Failed to send recurring scheduled email:", err);
  }
}

export async function sendInvoiceEmail(
  customer: {
    name: string;
    email: string;
  },
  invoice: {
    invoice_number: string;
    total: number;
    due_date: string | null;
    notes: string | null;
    line_items: { description: string; quantity: number; unit_price: number; total: number }[];
  },
  company: { name: string; phone: string | null }
) {
  const dueDateStr = invoice.due_date
    ? new Date(invoice.due_date + "T00:00:00").toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : "Upon receipt";

  const lineItemRows = invoice.line_items
    .map(
      (li) => `
      <tr>
        <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7;">${escapeHtml(li.description)}</td>
        <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7; text-align: center;">${li.quantity}</td>
        <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7; text-align: right;">$${li.unit_price.toFixed(2)}</td>
        <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7; text-align: right; font-weight: 600;">$${li.total.toFixed(2)}</td>
      </tr>`
    )
    .join("");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #1a1a1a;">
      <div style="border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 24px;">
        <h2 style="margin: 0; color: #1a1a1a;">${escapeHtml(company.name)}</h2>
        <p style="margin: 4px 0 0; color: #71717a; font-size: 13px;">Invoice ${escapeHtml(invoice.invoice_number)}</p>
      </div>

      <p>Hi ${escapeHtml(customer.name)},</p>
      <p>Here's your invoice from <strong>${escapeHtml(company.name)}</strong>.</p>

      <div style="background: #fafafa; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <thead>
            <tr style="color: #71717a; font-size: 12px; text-transform: uppercase;">
              <th style="text-align: left; padding-bottom: 8px; border-bottom: 1px solid #e4e4e7;">Description</th>
              <th style="text-align: center; padding-bottom: 8px; border-bottom: 1px solid #e4e4e7;">Qty</th>
              <th style="text-align: right; padding-bottom: 8px; border-bottom: 1px solid #e4e4e7;">Price</th>
              <th style="text-align: right; padding-bottom: 8px; border-bottom: 1px solid #e4e4e7;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${lineItemRows}
          </tbody>
        </table>
        <div style="margin-top: 12px; padding-top: 12px; border-top: 2px solid #e4e4e7; text-align: right;">
          <span style="font-size: 18px; font-weight: 700;">Total: $${invoice.total.toFixed(2)}</span>
        </div>
      </div>

      <div style="background: #f0f9ff; border-radius: 8px; padding: 16px; margin: 20px 0; border-left: 3px solid #2563eb;">
        <p style="margin: 0; font-size: 14px;"><strong>Due:</strong> ${dueDateStr}</p>
        ${company.phone ? `<p style="margin: 4px 0 0; font-size: 14px;">Questions? Call <a href="tel:${escapeHtml(company.phone)}">${escapeHtml(company.phone)}</a></p>` : ""}
      </div>

      ${invoice.notes ? `<p style="color: #52525b; font-size: 13px; font-style: italic;">${escapeHtml(invoice.notes)}</p>` : ""}

      <p style="color: #71717a; font-size: 12px; margin-top: 32px;">Sent by ${escapeHtml(company.name)} via PestDesk</p>
    </div>
  `;

  try {
    await getResend().emails.send({
      from: FROM_ADDRESS,
      to: customer.email,
      subject: `Invoice ${invoice.invoice_number} — $${invoice.total.toFixed(2)} from ${company.name}`,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.error("[resend] Failed to send invoice email:", err);
    return { sent: false, error: err };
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
