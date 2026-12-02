import { createServiceClient } from "./supabase/server";
import { sendSms } from "./twilio";

function substituteVariables(
  template: string,
  vars: Record<string, string>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    return vars[key] ?? match;
  });
}

const SERVICE_KEYWORDS: Record<string, string[]> = {
  termite: ["termite", "wdo", "wood destroy"],
  mosquito: ["mosquito", "tick", "outdoor", "yard"],
  wildlife: ["wildlife", "animal", "raccoon", "squirrel", "bat", "rodent", "rat", "mouse", "opossum", "snake", "removal", "exclusion", "trapping"],
  commercial: ["commercial", "business", "restaurant", "warehouse", "office", "ipm"],
  "one-time": ["one-time", "one time", "single", "cleanout", "clean out", "move-in", "move in", "initial"],
};

function matchTemplate(
  templates: { id: string; name: string; body_template: string; is_default: boolean }[],
  serviceName: string
): (typeof templates)[number] {
  if (!serviceName || templates.length === 1) return templates[0];

  const svcLower = serviceName.toLowerCase();

  for (const [category, keywords] of Object.entries(SERVICE_KEYWORDS)) {
    const serviceMatches = keywords.some((kw) => svcLower.includes(kw));
    if (!serviceMatches) continue;

    const matched = templates.find((t) => {
      const tLower = t.name.toLowerCase();
      return keywords.some((kw) => tLower.includes(kw));
    });
    if (matched) return matched;
  }

  const directMatch = templates.find((t) =>
    t.name.toLowerCase().includes(svcLower) ||
    svcLower.includes(t.name.toLowerCase().replace(/\s*(agreement|contract|plan|program)\s*/gi, "").trim())
  );
  if (directMatch) return directMatch;

  const defaultTemplate = templates.find((t) => t.is_default);
  if (defaultTemplate) return defaultTemplate;

  const general = templates.find((t) => {
    const n = t.name.toLowerCase();
    return n.includes("general") || n.includes("standard") || n.includes("pest control");
  });
  if (general) return general;

  return templates[0];
}

export async function autoSendContract(opts: {
  companyId: string;
  customerId: string;
  servicePlanId?: string | null;
  serviceName?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
}): Promise<{ sent: boolean; method?: "sms" | "email" | "both"; templateUsed?: string; error?: string }> {
  const supabase = createServiceClient();

  const { data: allTemplates } = await supabase
    .from("contract_templates")
    .select("*")
    .eq("company_id", opts.companyId)
    .eq("active", true)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });

  if (!allTemplates || allTemplates.length === 0) {
    return { sent: false, error: "no_template" };
  }

  const template = matchTemplate(allTemplates, opts.serviceName || "");

  const [{ data: customer }, { data: company }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", opts.customerId).single(),
    supabase.from("companies").select("*").eq("id", opts.companyId).single(),
  ]);

  if (!customer) return { sent: false, error: "customer_not_found" };

  let servicePlan = null;
  let serviceName = opts.serviceName || "";
  if (opts.servicePlanId) {
    const { data: plan } = await supabase
      .from("service_plans")
      .select("*, service:services(name)")
      .eq("id", opts.servicePlanId)
      .single();
    servicePlan = plan;
    const svc = plan?.service;
    const planServiceName = Array.isArray(svc)
      ? svc[0]?.name ?? ""
      : (svc as { name: string } | null)?.name ?? "";
    if (planServiceName) serviceName = planServiceName;
  }

  const today = new Date();
  const vars: Record<string, string> = {
    customer_name: `${customer.first_name} ${customer.last_name}`.trim(),
    customer_first_name: customer.first_name || "",
    customer_last_name: customer.last_name || "",
    customer_address: [
      customer.address_line1,
      customer.address_city,
      customer.address_state,
      customer.address_zip,
    ]
      .filter(Boolean)
      .join(", "),
    customer_phone: customer.phone || "",
    customer_email: customer.email || "",
    company_name: company?.name || "",
    company_phone: company?.phone || "",
    company_email: company?.email || "",
    company_address: company?.address_line1
      ? `${company.address_line1}, ${company.address_city}, ${company.address_state} ${company.address_zip}`
      : "",
    service_name: serviceName,
    service_price: servicePlan?.price ? `$${servicePlan.price}` : "",
    service_interval: servicePlan?.interval || "",
    start_date: today.toISOString().split("T")[0],
    end_date: "",
    today_date: today.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    }),
  };

  const renderedHtml = substituteVariables(template.body_template, vars);

  const { data: agreement, error: insertErr } = await supabase
    .from("service_agreements")
    .insert({
      company_id: opts.companyId,
      customer_id: opts.customerId,
      template_id: template.id,
      service_plan_id: opts.servicePlanId || null,
      title: template.name,
      body_html: renderedHtml,
      status: "draft",
    })
    .select()
    .single();

  if (insertErr || !agreement) {
    return { sent: false, error: "insert_failed" };
  }

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");
  const signingUrl = `${baseUrl}/sign/${agreement.signing_token}`;
  const companyName = company?.name || "Your pest control company";

  let sentSms = false;
  let sentEmail = false;

  const phone = opts.customerPhone || customer.phone;
  if (phone) {
    const smsBody =
      `${companyName}: Your ${serviceName || "service"} agreement is ready to sign. ` +
      `Please review and sign here: ${signingUrl}`;
    const sid = await sendSms(phone, smsBody, opts.companyId);
    sentSms = !!sid;
  }

  const email = opts.customerEmail || customer.email;
  if (email) {
    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "PestDesk <noreply@getpestdesk.com>",
        to: email,
        subject: `${serviceName || "Service"} Agreement from ${companyName}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>${serviceName || "Service"} Agreement</h2>
            <p>Hi ${customer.first_name},</p>
            <p>${companyName} has sent you a ${serviceName ? serviceName.toLowerCase() + " " : ""}service agreement to review and sign before your upcoming appointment.</p>
            <p style="margin: 24px 0;">
              <a href="${signingUrl}" style="background-color: #16a34a; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600;">
                Review &amp; Sign Agreement
              </a>
            </p>
            <p style="color: #6b7280; font-size: 14px;">
              If the button doesn't work, copy and paste this link: ${signingUrl}
            </p>
          </div>
        `,
      }),
    });
    sentEmail = emailRes.ok;
  }

  if (sentSms || sentEmail) {
    await supabase
      .from("service_agreements")
      .update({
        status: "sent",
        sent_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", agreement.id);

    const method = sentSms && sentEmail ? "both" : sentSms ? "sms" : "email";
    return { sent: true, method, templateUsed: template.name };
  }

  return { sent: false, error: "no_contact_info" };
}
