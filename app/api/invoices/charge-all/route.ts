import { NextResponse } from "next/server";
import { getCompanyForDashboard } from "@/lib/admin";
import { chargeCustomer, isConnectConfigured } from "@/lib/stripe-connect";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST() {
  if (!isConnectConfigured()) {
    return NextResponse.json(
      { error: "Stripe Connect not configured" },
      { status: 400 }
    );
  }

  const { company } = await getCompanyForDashboard();
  const supabase = createServiceClient();

  // Get all sent/overdue invoices where customer has card on file
  const { data: invoices } = await supabase
    .from("invoices")
    .select(
      "id, customer_id, total, amount_paid, invoice_number, customer:customers(id, first_name, last_name, stripe_customer_id, card_on_file, card_exp_month, card_exp_year)"
    )
    .eq("company_id", company.id)
    .in("status", ["sent", "overdue"]);

  if (!invoices?.length) {
    return NextResponse.json({
      charged: 0,
      failed: 0,
      skipped: 0,
      total_collected: 0,
      results: [],
    });
  }

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const results: Array<{
    invoice_id: string;
    invoice_number: string;
    customer_name: string;
    amount: number;
    status: "charged" | "failed" | "skipped";
    error?: string;
  }> = [];

  let charged = 0;
  let failed = 0;
  let skipped = 0;
  let totalCollected = 0;

  for (const inv of invoices) {
    const balance = inv.total - inv.amount_paid;
    if (balance <= 0) continue;

    const customer = Array.isArray(inv.customer)
      ? inv.customer[0]
      : inv.customer;

    if (!customer?.stripe_customer_id || !customer?.card_on_file) {
      skipped++;
      results.push({
        invoice_id: inv.id,
        invoice_number: inv.invoice_number,
        customer_name: `${customer?.first_name ?? ""} ${customer?.last_name ?? ""}`.trim(),
        amount: balance,
        status: "skipped",
        error: !customer?.stripe_customer_id
          ? "No Stripe account"
          : "No card on file",
      });
      continue;
    }

    // Check if card is expired
    if (
      customer.card_exp_year &&
      customer.card_exp_month &&
      (customer.card_exp_year < currentYear ||
        (customer.card_exp_year === currentYear &&
          customer.card_exp_month < currentMonth))
    ) {
      skipped++;
      results.push({
        invoice_id: inv.id,
        invoice_number: inv.invoice_number,
        customer_name: `${customer.first_name} ${customer.last_name}`,
        amount: balance,
        status: "skipped",
        error: "Card expired",
      });
      continue;
    }

    try {
      const intent = await chargeCustomer(
        customer.stripe_customer_id,
        balance,
        `Invoice ${inv.invoice_number}`
      );

      await supabase
        .from("invoices")
        .update({
          status: "paid",
          amount_paid: inv.total,
          payment_method: "card",
          paid_at: new Date().toISOString(),
          stripe_payment_intent_id: intent.id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", inv.id);

      charged++;
      totalCollected += balance;
      results.push({
        invoice_id: inv.id,
        invoice_number: inv.invoice_number,
        customer_name: `${customer.first_name} ${customer.last_name}`,
        amount: balance,
        status: "charged",
      });
    } catch (err) {
      failed++;
      results.push({
        invoice_id: inv.id,
        invoice_number: inv.invoice_number,
        customer_name: `${customer.first_name} ${customer.last_name}`,
        amount: balance,
        status: "failed",
        error: err instanceof Error ? err.message : "Charge failed",
      });
    }
  }

  return NextResponse.json({
    charged,
    failed,
    skipped,
    total_collected: totalCollected,
    results,
  });
}
