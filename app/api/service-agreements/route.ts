import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { sendSms } from "@/lib/twilio";

function substituteVariables(
  template: string,
  vars: Record<string, string>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    return vars[key] ?? match;
  });
}

export async function GET(request: Request) {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const url = new URL(request.url);
    const customerId = url.searchParams.get("customer_id");

    let query = db
      .from("service_agreements")
      // components/contracts/customer-contracts.tsx; no signer IP or user agent.
      .select("id, title, status, signed_at, signed_by_name, sent_at, signing_token, created_at, template:contract_templates(name)")
      .eq("company_id", auth.companyId)
      .order("created_at", { ascending: false });

    if (customerId) {
      query = query.eq("customer_id", customerId);
    }

    const { data } = await query;
    return NextResponse.json(data ?? []);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();
    const body = await request.json();

    if (!body.customer_id || !body.template_id)
      return NextResponse.json(
        { error: "customer_id and template_id required" },
        { status: 400 }
      );

    const [{ data: template }, { data: customer }, { data: company }] =
      await Promise.all([
        db
          .from("contract_templates")
          .select("*")
          .eq("id", body.template_id)
          .eq("company_id", auth.companyId)
          .single(),
        db
          .from("customers")
          .select("*")
          .eq("id", body.customer_id)
          .eq("company_id", auth.companyId)
          .single(),
        db
          .from("companies")
          .select("*")
          .eq("id", auth.companyId)
          .single(),
      ]);

    if (!template)
      return NextResponse.json(
        { error: "Template not found" },
        { status: 404 }
      );
    if (!customer)
      return NextResponse.json(
        { error: "Customer not found" },
        { status: 404 }
      );

    let servicePlan = null;
    let serviceName = "";
    if (body.service_plan_id) {
      const { data: plan } = await db
        .from("service_plans")
        .select("*, service:services(name)")
        .eq("id", body.service_plan_id)
        .eq("company_id", auth.companyId)
        .single();
      if (!plan)
        return NextResponse.json({ error: "Service plan not found" }, { status: 404 });
      servicePlan = plan;
      const svc = plan?.service;
      serviceName = Array.isArray(svc)
        ? svc[0]?.name ?? ""
        : (svc as { name: string } | null)?.name ?? "";
    }

    const today = new Date();
    const vars: Record<string, string> = {
      customer_name: `${customer.first_name} ${customer.last_name}`,
      customer_first_name: customer.first_name || "",
      customer_last_name: customer.last_name || "",
      customer_address: `${customer.address_line1}, ${customer.address_city}, ${customer.address_state} ${customer.address_zip}`,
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
      start_date: body.start_date || today.toISOString().split("T")[0],
      end_date: body.end_date || "",
      today_date: today.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      }),
      ...(body.custom_variables || {}),
    };

    const renderedHtml = substituteVariables(template.body_template, vars);

    const { data: agreement, error } = await db
      .from("service_agreements")
      .insert({
        company_id: auth.companyId,
        customer_id: body.customer_id,
        template_id: body.template_id,
        service_plan_id: body.service_plan_id || null,
        title: body.title || template.name,
        body_html: renderedHtml,
        status: "draft",
        start_date: body.start_date || null,
        end_date: body.end_date || null,
        auto_renew: body.auto_renew ?? false,
        cancellation_terms: body.cancellation_terms || null,
      })
      .select()
      .single();

    if (error)
      return NextResponse.json({ error: "Insert failed" }, { status: 500 });

    if (body.send) {
      const baseUrl =
        process.env.NEXT_PUBLIC_APP_URL ||
        (process.env.VERCEL_URL
          ? `https://${process.env.VERCEL_URL}`
          : "http://localhost:3000");
      const signingUrl = `${baseUrl}/sign/${agreement.signing_token}`;
      const companyName = company?.name || "Your pest control company";

      let sentSms = false;
      let sentEmail = false;

      if (customer.phone) {
        const smsBody =
          `${companyName}: Your ${serviceName || "service"} agreement is ready to sign. ` +
          `Please review and sign here: ${signingUrl}`;
        const sid = await sendSms(customer.phone, smsBody, auth.companyId);
        sentSms = !!sid;
      }

      if (customer.email) {
        const emailRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from:
              process.env.EMAIL_FROM || "PestDesk <noreply@getpestdesk.com>",
            to: customer.email,
            subject: `${serviceName || "Service"} Agreement from ${companyName}`,
            html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;"><h2>${serviceName || "Service"} Agreement</h2><p>Hi ${customer.first_name},</p><p>${companyName} has sent you a service agreement to review and sign.</p><p style="margin:24px 0;"><a href="${signingUrl}" style="background-color:#16a34a;color:white;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">Review &amp; Sign Agreement</a></p><p style="color:#6b7280;font-size:14px;">If the button doesn't work, copy and paste this link: ${signingUrl}</p></div>`,
          }),
        });
        sentEmail = emailRes.ok;
      }

      if (sentSms || sentEmail) {
        const { error: statusError } = await db
          .from("service_agreements")
          .update({
            status: "sent",
            sent_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", agreement.id);
        if (statusError) {
          console.error("[agreements] Sent but not marked as sent:", { agreement_id: agreement.id, error: statusError });
          return NextResponse.json(
            { error: "The agreement was sent but could not be marked as sent. Do not send it again." },
            { status: 500 }
          );
        }

        const method =
          sentSms && sentEmail ? "both" : sentSms ? "sms" : "email";
        return NextResponse.json({ ...agreement, status: "sent", method });
      }

      return NextResponse.json({ ...agreement, error: "no_contact_info" });
    }

    return NextResponse.json(agreement);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
