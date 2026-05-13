import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendInvoiceEmail } from "@/lib/resend";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const today = new Date().toISOString().split("T")[0];
  const now = new Date().toISOString();

  const { data: plans } = await supabase
    .from("service_plans")
    .select(
      `id, company_id, customer_id, service_id, interval, price, next_service_date,
       auto_charge, invoice_in_advance, last_invoiced_date,
       services!inner(name),
       customers!inner(first_name, last_name, email, stripe_customer_id, card_on_file, portal_token),
       companies!inner(id, name, phone, default_tax_rate, stripe_connect_account_id)`
    )
    .eq("status", "active")
    .eq("invoice_in_advance", true)
    .lte("next_service_date", today);

  if (!plans?.length) {
    return NextResponse.json({ created: 0 });
  }

  let created = 0;

  for (const plan of plans) {
    const customer = plan.customers as any;
    const company = plan.companies as any;
    const service = plan.services as any;

    if (plan.last_invoiced_date === today) continue;

    const { data: numResult } = await supabase.rpc("next_invoice_number", {
      p_company_id: plan.company_id,
    });
    const invoiceNumber = numResult || `INV-${Date.now()}`;

    const taxRate = company.default_tax_rate ?? 0;
    const subtotal = plan.price;
    const taxAmount = Math.round(subtotal * taxRate * 100) / 100;
    const total = Math.round((subtotal + taxAmount) * 100) / 100;

    const dueDate = plan.next_service_date;

    const { data: invoice } = await supabase
      .from("invoices")
      .insert({
        company_id: plan.company_id,
        customer_id: plan.customer_id,
        invoice_number: invoiceNumber,
        subtotal,
        tax_rate: taxRate,
        tax_amount: taxAmount,
        total,
        due_date: dueDate,
        status: "sent",
        notes: `Recurring ${service.name} service`,
      })
      .select("id, payment_token")
      .single();

    if (!invoice) continue;

    await supabase.from("invoice_line_items").insert({
      invoice_id: invoice.id,
      description: `${service.name} — ${plan.interval} service`,
      quantity: 1,
      unit_price: plan.price,
      total: plan.price,
      service_id: plan.service_id,
    });

    const nextDate = advanceDate(plan.next_service_date, plan.interval);
    await supabase
      .from("service_plans")
      .update({
        last_invoiced_date: today,
        next_service_date: nextDate,
        updated_at: now,
      })
      .eq("id", plan.id);

    if (customer.email) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://pestdesk.vercel.app";
      await sendInvoiceEmail(
        { name: `${customer.first_name} ${customer.last_name}`, email: customer.email },
        {
          invoice_number: invoiceNumber,
          total,
          subtotal,
          tax_rate: taxRate,
          tax_amount: taxAmount,
          amount_paid: 0,
          due_date: dueDate,
          notes: `Recurring ${service.name} service`,
          additional_info: null,
          created_at: now,
          line_items: [
            { description: `${service.name} — ${plan.interval} service`, quantity: 1, unit_price: plan.price, total: plan.price },
          ],
          payment_token: invoice.payment_token,
        },
        { name: company.name, phone: company.phone, logo_url: null }
      );

      await supabase
        .from("invoices")
        .update({ sent_at: now })
        .eq("id", invoice.id);
    }

    created++;
  }

  return NextResponse.json({ created });
}

function advanceDate(dateStr: string, interval: string): string {
  const d = new Date(dateStr + "T00:00:00");
  switch (interval) {
    case "monthly":
      d.setMonth(d.getMonth() + 1);
      break;
    case "bi_monthly":
      d.setMonth(d.getMonth() + 2);
      break;
    case "quarterly":
      d.setMonth(d.getMonth() + 3);
      break;
    case "semi_annual":
      d.setMonth(d.getMonth() + 6);
      break;
    case "annual":
      d.setFullYear(d.getFullYear() + 1);
      break;
    default:
      d.setMonth(d.getMonth() + 1);
  }
  return d.toISOString().split("T")[0];
}
