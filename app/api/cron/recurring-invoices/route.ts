import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendInvoiceEmail } from "@/lib/resend";
import { chargeCustomer } from "@/lib/stripe-connect";
import { canAutoCharge } from "@/lib/autopay";
import { dayKey } from "@/lib/lead-metrics";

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
       customers!inner(first_name, last_name, email, status, stripe_customer_id, card_on_file, card_exp_month, card_exp_year, portal_token),
       companies!inner(id, name, phone, timezone, default_tax_rate, stripe_connect_account_id)`
    )
    .eq("status", "active")
    .eq("invoice_in_advance", true)
    .lte("next_service_date", today);

  if (!plans?.length) {
    return NextResponse.json({ created: 0 });
  }

  let created = 0;
  // Writes that failed, so the run reports them instead of looking clean.
  const failures: string[] = [];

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

    const { data: invoice, error: invoiceError } = await supabase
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

    if (invoiceError || !invoice) {
      console.error("[recurring-invoices] Invoice insert failed:", { plan_id: plan.id, error: invoiceError });
      failures.push(`plan ${plan.id}: invoice not created`);
      continue;
    }

    const { error: lineError } = await supabase.from("invoice_line_items").insert({
      invoice_id: invoice.id,
      description: `${service.name} — ${plan.interval} service`,
      quantity: 1,
      unit_price: plan.price,
      total: plan.price,
      service_id: plan.service_id,
    });

    if (lineError) {
      console.error("[recurring-invoices] Line item insert failed:", { invoice_id: invoice.id, error: lineError });
      failures.push(`invoice ${invoice.id}: line item not saved`);
    }

    const { error: planError } = await supabase
      .from("service_plans")
      .update({
        last_invoiced_date: today,
        updated_at: now,
      })
      .eq("id", plan.id);

    // If this is not saved, the next run invoices the same plan again.
    if (planError) {
      console.error("[recurring-invoices] Plan update failed:", { plan_id: plan.id, error: planError });
      failures.push(`plan ${plan.id}: last invoiced date not saved`);
    }

    let chargedButNotSaved = false;

    // Same rule as Charge all: AutoPay on, an active customer, and a card
    // that has not expired. Otherwise the invoice is emailed for payment.
    const autoCharge =
      plan.auto_charge && canAutoCharge(customer, dayKey(new Date(), company.timezone));
    if (plan.auto_charge && !autoCharge) {
      console.log("[recurring-invoices] AutoPay skipped, no usable card or inactive customer:", {
        plan_id: plan.id,
        invoice_id: invoice.id,
      });
    }

    if (autoCharge && company.stripe_connect_account_id && total > 0) {
      try {
        const chargeResult = await chargeCustomer(
          customer.stripe_customer_id,
          total,
          `Invoice ${invoiceNumber} — recurring ${service.name} service`,
          company.stripe_connect_account_id
        );

        const { error: saveError } = await supabase
          .from("invoices")
          .update({
            status: "paid",
            amount_paid: total,
            payment_method: "card",
            paid_at: now,
            stripe_payment_intent_id: chargeResult.id,
            updated_at: now,
          })
          .eq("id", invoice.id);

        // The card has been charged at this point. Report the payment id and
        // do not email an invoice that asks for payment again.
        if (saveError) {
          console.error("[recurring-invoices] Card charged but invoice update failed:", {
            invoice_id: invoice.id,
            payment_intent_id: chargeResult.id,
            error: saveError,
          });
          failures.push(`invoice ${invoice.id}: charged (${chargeResult.id}) but not marked paid`);
          chargedButNotSaved = true;
        }
      } catch (err) {
        console.error("[recurring-invoices] Auto-charge failed:", err);
        // Invoice stays as "sent" so the customer can pay manually
      }
    }

    if (customer.email && !chargedButNotSaved) {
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

      const { error: sentError } = await supabase
        .from("invoices")
        .update({ sent_at: now })
        .eq("id", invoice.id);

      if (sentError) {
        console.error("[recurring-invoices] Sent date update failed:", { invoice_id: invoice.id, error: sentError });
        failures.push(`invoice ${invoice.id}: sent date not saved`);
      }
    }

    created++;
  }

  if (failures.length > 0) {
    return NextResponse.json({ created, failures }, { status: 500 });
  }

  return NextResponse.json({ created });
}

