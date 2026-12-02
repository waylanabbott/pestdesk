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

// Returns whether the email was handed to Resend, so the caller can tell the
// user when it wasn't.
export async function sendEmailVerification(params: { name: string; email: string; link: string }): Promise<boolean> {
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #1a1a1a;">
      <h2>Confirm your email</h2>
      <p>Hi ${escapeHtml(params.name)},</p>
      <p>Confirm this address to send texts, invoices and contracts, buy a phone number and manage billing in PestDesk.</p>
      <p style="margin: 24px 0;">
        <a href="${escapeHtml(params.link)}" style="background: #2563eb; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600;">Confirm email</a>
      </p>
      <p style="color: #71717a; font-size: 13px;">The link works once and expires in 7 days. If you didn't sign up for PestDesk, ignore this email.</p>
    </div>
  `;

  try {
    const { error } = await getResend().emails.send({
      from: FROM_ADDRESS,
      to: params.email,
      subject: "Confirm your PestDesk email",
      html,
    });
    if (error) {
      console.error("[resend] Verification email rejected:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[resend] Failed to send verification email:", err);
    return false;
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

interface InvoiceEmailChemical {
  name: string;
  active_ingredient: string;
  epa_number: string;
}

interface InvoiceEmailAdditionalInfo {
  technician?: string;
  chemicals?: InvoiceEmailChemical[];
  issues_targeted?: string;
  locations_treated?: string;
}

export async function sendInvoiceEmail(
  customer: {
    name: string;
    email: string;
  },
  invoice: {
    invoice_number: string;
    total: number;
    subtotal: number;
    tax_rate: number;
    tax_amount: number;
    amount_paid: number;
    due_date: string | null;
    notes: string | null;
    additional_info: InvoiceEmailAdditionalInfo | null;
    created_at: string;
    line_items: { description: string; quantity: number; unit_price: number; total: number }[];
    payment_token?: string | null;
  },
  company: { name: string; phone: string | null; logo_url: string | null }
) {
  const e = escapeHtml;
  const info = invoice.additional_info;
  const amountDue = invoice.total - invoice.amount_paid;

  const serviceDate = new Date(invoice.created_at).toLocaleDateString("en-US", {
    weekday: "long",
    month: "numeric",
    day: "numeric",
  });

  const sectionHeader = (title: string, rightHtml = "") => `
    <div style="background: #1a1a1a; color: #fff; padding: 10px 16px; border-radius: 6px 6px 0 0; display: flex; justify-content: space-between; align-items: center;">
      <span style="font-size: 16px; font-weight: 700;">${title}</span>
      ${rightHtml}
    </div>`;

  const sectionWrap = (header: string, body: string) => `
    <div style="background: #fff; border-radius: 6px; margin-bottom: 16px; overflow: hidden; border: 1px solid #e4e4e7;">
      ${header}
      <div style="padding: 16px;">${body}</div>
    </div>`;

  let completedServiceHtml = "";
  if (info?.technician) {
    completedServiceHtml = sectionWrap(
      sectionHeader("Completed Service"),
      `<p style="margin:0; font-size:14px;">My name is <strong>${e(info.technician)}</strong>, I recently performed a pest control treatment on your home on <strong>${serviceDate}</strong>.</p>
       <p style="margin:10px 0 0; font-size:14px; color:#52525b;">We strive to provide our customers the best possible service. Thank you for choosing us to be your pest professionals!</p>`
    );
  }

  let productsHtml = "";
  if (info?.chemicals?.length) {
    const chemRows = info.chemicals.map((c) =>
      `<div style="padding: 8px 0; border-bottom: 1px solid #f0f0f0;">
        <strong>${e(c.name)}</strong>${c.active_ingredient ? ` <span style="color:#2563eb;">(${e(c.active_ingredient)})</span>` : ""}
        ${c.epa_number ? `<br/><span style="font-size:12px; color:#71717a;">EPA # ${e(c.epa_number)}</span>` : ""}
      </div>`
    ).join("");
    productsHtml = sectionWrap(sectionHeader("Products Used"), chemRows);
  }

  let issuesHtml = "";
  if (info?.issues_targeted) {
    issuesHtml = sectionWrap(
      sectionHeader("Issues Targeted"),
      `<p style="margin:0; font-size:14px;">${e(info.issues_targeted)}</p>`
    );
  }

  let locationsHtml = "";
  if (info?.locations_treated) {
    locationsHtml = sectionWrap(
      sectionHeader("Locations Treated"),
      `<p style="margin:0; font-size:14px;">${e(info.locations_treated)}</p>`
    );
  }

  let cautionHtml = "";
  if (info?.chemicals?.length) {
    cautionHtml = sectionWrap(
      sectionHeader("Caution"),
      `<p style="margin:0; font-size:13px; color:#52525b;">${e(company.name)} is committed to the safety of our customers and our environment. All materials used by ${e(company.name)} have been registered by the Environmental Protection Agency. Please avoid unnecessary contact with materials and comply with all instructions and recommendations from our technicians. Thanks for your patronage! National Emergency Poison Control: (800) 222-1222</p>`
    );
  }

  const lineItemRows = invoice.line_items.map((li) => `
    <tr>
      <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0; font-size:14px;">${e(li.description)}</td>
      <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0; text-align:right; font-size:14px;">$${li.total.toFixed(2)}</td>
    </tr>`
  ).join("");

  const invoiceItemsHtml = sectionWrap(
    sectionHeader("Invoice Items", `<div style="text-align:right;"><span style="font-size:18px; font-weight:700;">$${amountDue.toFixed(2)}</span><br/><span style="font-size:11px; opacity:0.7;">Amount Due</span></div>`),
    `<table style="width:100%; border-collapse:collapse;">
      <tbody>${lineItemRows}</tbody>
    </table>
    <div style="margin-top:12px; padding-top:12px; border-top:1px solid #e4e4e7;">
      <table style="width:100%; font-size:14px;">
        <tr><td style="padding:4px 0; color:#71717a;">Subtotal</td><td style="text-align:right;">$${invoice.subtotal.toFixed(2)}</td></tr>
        <tr><td style="padding:4px 0; color:#71717a;">Tax (${(invoice.tax_rate * 100).toFixed(2)}%)</td><td style="text-align:right;">$${invoice.tax_amount.toFixed(2)}</td></tr>
        <tr style="border-top:1px solid #e4e4e7;"><td style="padding:8px 0; font-weight:700;">Service Total</td><td style="text-align:right; font-weight:700;">$${invoice.total.toFixed(2)}</td></tr>
        ${invoice.amount_paid > 0 ? `<tr><td style="padding:4px 0; color:#71717a;">Previous Payments</td><td style="text-align:right;">-$${invoice.amount_paid.toFixed(2)}</td></tr>` : ""}
        <tr style="border-top:2px solid #1a1a1a;"><td style="padding:10px 0; font-weight:700; font-size:16px;">Amount Due</td><td style="text-align:right; font-weight:700; font-size:16px;">$${amountDue.toFixed(2)}</td></tr>
      </table>
    </div>
    ${invoice.notes ? `<div style="margin-top:12px; padding:12px; background:#fafafa; border-radius:6px; font-size:13px; color:#52525b; font-style:italic;">${e(invoice.notes)}</div>` : ""}`
  );

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background: #f4f4f5; padding: 24px;">
      <!-- Header -->
      <div style="background: #1a1a1a; border-radius: 6px; padding: 20px; margin-bottom: 16px;">
        <table style="width:100%;"><tr>
          <td>
            ${company.logo_url ? `<img src="${e(company.logo_url)}" alt="${e(company.name)}" style="max-height:60px; max-width:200px; display:block;" />` : `<h2 style="margin:0; font-size:20px; color:#fff;">${e(company.name)}</h2>`}
          </td>
          <td style="text-align:right; vertical-align:middle;">
            <span style="font-size:14px; font-weight:600; color:#fff;">${e(company.name)}</span>
            ${company.phone ? `<br/><span style="font-size:18px; font-weight:700; color:#fff;">${e(company.phone)}</span>` : ""}
          </td>
        </tr></table>
      </div>

      ${completedServiceHtml}
      ${productsHtml}
      ${issuesHtml}
      ${locationsHtml}
      ${cautionHtml}
      ${invoiceItemsHtml}

      ${invoice.payment_token && amountDue > 0 ? `
      <div style="text-align:center; margin: 20px 0;">
        <a href="${process.env.NEXT_PUBLIC_APP_URL ?? "https://pestdesk.vercel.app"}/pay/${invoice.payment_token}" style="display:inline-block; background:#16a34a; color:#fff; padding:14px 40px; border-radius:6px; font-size:16px; font-weight:700; text-decoration:none;">
          Pay $${amountDue.toFixed(2)} Now
        </a>
        <p style="margin-top:8px; font-size:12px; color:#71717a;">Secure payment via Stripe</p>
      </div>
      ` : ""}

      <p style="text-align:center; color:#71717a; font-size:12px; margin-top:24px;">
        Sent by ${e(company.name)} via PestDesk
      </p>
    </div>
  `;

  try {
    const fromName = `${company.name} via PestDesk`;
    const fromAddress = FROM_ADDRESS.replace(/^[^<]*/, `${fromName} `);
    await getResend().emails.send({
      from: fromAddress,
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

export async function sendPaymentReceipt(
  customer: { name: string; email: string },
  payment: {
    invoice_number: string;
    amount: number;
    payment_method: string;
    paid_at: string;
  },
  company: { name: string; phone: string | null },
  portalUrl?: string | null
) {
  const e = escapeHtml;
  const paidDate = new Date(payment.paid_at).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const methodLabel: Record<string, string> = {
    card: "Credit/Debit Card",
    cash: "Cash",
    check: "Check",
    zelle: "Zelle",
    ach: "Bank Transfer",
    other: "Other",
  };

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #1a1a1a;">
      <div style="background: #16a34a; border-radius: 8px 8px 0 0; padding: 24px; text-align: center;">
        <h2 style="margin: 0; color: #fff; font-size: 20px;">Payment Received</h2>
      </div>
      <div style="border: 1px solid #e4e4e7; border-top: none; border-radius: 0 0 8px 8px; padding: 24px;">
        <p>Hi ${e(customer.name)},</p>
        <p>We received your payment. Thank you!</p>

        <div style="background: #f4f4f5; border-radius: 8px; padding: 16px 20px; margin: 20px 0;">
          <table style="width: 100%; font-size: 14px;">
            <tr>
              <td style="padding: 6px 0; color: #71717a;">Invoice</td>
              <td style="text-align: right; font-weight: 600;">${e(payment.invoice_number)}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #71717a;">Amount Paid</td>
              <td style="text-align: right; font-weight: 700; font-size: 18px; color: #16a34a;">$${payment.amount.toFixed(2)}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #71717a;">Payment Method</td>
              <td style="text-align: right;">${methodLabel[payment.payment_method] ?? payment.payment_method}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #71717a;">Date</td>
              <td style="text-align: right;">${paidDate}</td>
            </tr>
          </table>
        </div>

        ${portalUrl ? `
        <div style="text-align: center; margin: 20px 0;">
          <a href="${portalUrl}" style="display: inline-block; background: #1a1a1a; color: #fff; padding: 12px 32px; border-radius: 6px; font-size: 14px; font-weight: 600; text-decoration: none;">
            View All Invoices
          </a>
        </div>
        ` : ""}

        <p style="font-size: 13px; color: #71717a;">
          If you have questions about this payment, please contact ${e(company.name)}${company.phone ? ` at ${e(company.phone)}` : ""}.
        </p>
      </div>
      <p style="text-align: center; color: #a1a1aa; font-size: 11px; margin-top: 16px;">
        Sent by ${e(company.name)} via PestDesk
      </p>
    </div>
  `;

  try {
    const fromName = `${company.name} via PestDesk`;
    const fromAddress = FROM_ADDRESS.replace(/^[^<]*/, `${fromName} `);
    await getResend().emails.send({
      from: fromAddress,
      to: customer.email,
      subject: `Payment receipt — $${payment.amount.toFixed(2)} for ${payment.invoice_number}`,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.error("[resend] Failed to send payment receipt:", err);
    return { sent: false, error: err };
  }
}

export async function sendMonthlyStatement(
  customer: { name: string; email: string },
  statement: {
    period: string;
    invoices: { invoice_number: string; date: string; amount: number; status: string }[];
    payments: { date: string; amount: number; method: string }[];
    opening_balance: number;
    total_charges: number;
    total_payments: number;
    closing_balance: number;
  },
  company: { name: string; phone: string | null },
  portalUrl?: string | null
) {
  const e = escapeHtml;

  const invoiceRows = statement.invoices.map((inv) => `
    <tr>
      <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0; font-size: 13px;">${e(inv.date)}</td>
      <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0; font-size: 13px;">${e(inv.invoice_number)}</td>
      <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0; font-size: 13px; text-align: right;">$${inv.amount.toFixed(2)}</td>
      <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0; font-size: 13px; text-align: right;">
        <span style="color: ${inv.status === "paid" ? "#16a34a" : inv.status === "overdue" ? "#dc2626" : "#71717a"};">${inv.status}</span>
      </td>
    </tr>
  `).join("");

  const paymentRows = statement.payments.map((p) => `
    <tr>
      <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0; font-size: 13px;">${e(p.date)}</td>
      <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0; font-size: 13px;">${p.method}</td>
      <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0; font-size: 13px; text-align: right; color: #16a34a;">-$${p.amount.toFixed(2)}</td>
    </tr>
  `).join("");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <div style="background: #1a1a1a; border-radius: 8px 8px 0 0; padding: 20px;">
        <h2 style="margin: 0; color: #fff; font-size: 18px;">${e(company.name)}</h2>
        <p style="margin: 4px 0 0; color: #a1a1aa; font-size: 13px;">Monthly Statement — ${e(statement.period)}</p>
      </div>
      <div style="border: 1px solid #e4e4e7; border-top: none; border-radius: 0 0 8px 8px; padding: 24px;">
        <p>Hi ${e(customer.name)},</p>
        <p style="font-size: 14px;">Here's your account summary for ${e(statement.period)}.</p>

        <div style="background: #f4f4f5; border-radius: 8px; padding: 16px 20px; margin: 20px 0;">
          <table style="width: 100%; font-size: 14px;">
            <tr>
              <td style="padding: 6px 0; color: #71717a;">Opening Balance</td>
              <td style="text-align: right;">$${statement.opening_balance.toFixed(2)}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #71717a;">Charges</td>
              <td style="text-align: right;">$${statement.total_charges.toFixed(2)}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #71717a;">Payments</td>
              <td style="text-align: right; color: #16a34a;">-$${statement.total_payments.toFixed(2)}</td>
            </tr>
            <tr style="border-top: 2px solid #1a1a1a;">
              <td style="padding: 10px 0; font-weight: 700; font-size: 16px;">Balance Due</td>
              <td style="text-align: right; font-weight: 700; font-size: 16px; color: ${statement.closing_balance > 0 ? "#dc2626" : "#16a34a"};">$${statement.closing_balance.toFixed(2)}</td>
            </tr>
          </table>
        </div>

        ${statement.invoices.length > 0 ? `
        <h3 style="font-size: 14px; margin: 24px 0 8px;">Invoices</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr>
              <th style="text-align: left; padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-size: 12px; color: #71717a;">Date</th>
              <th style="text-align: left; padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-size: 12px; color: #71717a;">Invoice</th>
              <th style="text-align: right; padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-size: 12px; color: #71717a;">Amount</th>
              <th style="text-align: right; padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-size: 12px; color: #71717a;">Status</th>
            </tr>
          </thead>
          <tbody>${invoiceRows}</tbody>
        </table>
        ` : ""}

        ${statement.payments.length > 0 ? `
        <h3 style="font-size: 14px; margin: 24px 0 8px;">Payments Received</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <thead>
            <tr>
              <th style="text-align: left; padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-size: 12px; color: #71717a;">Date</th>
              <th style="text-align: left; padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-size: 12px; color: #71717a;">Method</th>
              <th style="text-align: right; padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-size: 12px; color: #71717a;">Amount</th>
            </tr>
          </thead>
          <tbody>${paymentRows}</tbody>
        </table>
        ` : ""}

        ${portalUrl ? `
        <div style="text-align: center; margin: 24px 0;">
          <a href="${portalUrl}" style="display: inline-block; background: #1a1a1a; color: #fff; padding: 12px 32px; border-radius: 6px; font-size: 14px; font-weight: 600; text-decoration: none;">
            View Account & Pay Online
          </a>
        </div>
        ` : ""}

        <p style="font-size: 13px; color: #71717a;">
          Questions? Contact ${e(company.name)}${company.phone ? ` at ${e(company.phone)}` : ""}.
        </p>
      </div>
      <p style="text-align: center; color: #a1a1aa; font-size: 11px; margin-top: 16px;">
        Sent by ${e(company.name)} via PestDesk
      </p>
    </div>
  `;

  try {
    const fromName = `${company.name} via PestDesk`;
    const fromAddress = FROM_ADDRESS.replace(/^[^<]*/, `${fromName} `);
    await getResend().emails.send({
      from: fromAddress,
      to: customer.email,
      subject: `Account Statement — ${statement.period} from ${company.name}`,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.error("[resend] Failed to send statement:", err);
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
