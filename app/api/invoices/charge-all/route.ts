import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { getImpersonatedCompanyId, isAdminEmail } from "@/lib/admin";
import { chargeCustomer } from "@/lib/stripe-connect";

export async function POST(request: Request) {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Block admin impersonation for payment operations
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user && isAdminEmail(user.email) && await getImpersonatedCompanyId()) {
    return NextResponse.json({ error: "Payment operations are not available during admin impersonation" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  if (!body.confirm) {
    return NextResponse.json({ error: "Requires { confirm: true } to proceed" }, { status: 400 });
  }
  const limit = typeof body.limit === "number" ? body.limit : 50;

  const svc = createServiceClient();

  const { data: company } = await svc
    .from("companies")
    .select("id, stripe_connect_account_id")
    .eq("id", auth.companyId)
    .single();

  const connectedAccountId = company?.stripe_connect_account_id;
  if (!connectedAccountId) {
    return NextResponse.json(
      { error: "Connect Stripe in Settings to charge cards" },
      { status: 400 }
    );
  }

  const { data: invoices } = await svc
    .from("invoices")
    .select(
      "id, customer_id, total, amount_paid, invoice_number, customer:customers(id, first_name, last_name, stripe_customer_id, card_on_file, card_exp_month, card_exp_year)"
    )
    .eq("company_id", auth.companyId)
    .in("status", ["sent", "overdue"])
    .limit(limit);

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
    payment_intent_id?: string;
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
        `Invoice ${inv.invoice_number}`,
        connectedAccountId
      );

      const { error: saveError } = await svc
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

      // The card has been charged at this point, so report the payment id.
      if (saveError) {
        console.error("[charge-all] Card charged but invoice update failed:", {
          invoice_id: inv.id,
          payment_intent_id: intent.id,
          error: saveError,
        });
        failed++;
        results.push({
          invoice_id: inv.id,
          invoice_number: inv.invoice_number,
          customer_name: `${customer.first_name} ${customer.last_name}`,
          amount: balance,
          status: "failed",
          error: "Card was charged but the invoice could not be updated",
          payment_intent_id: intent.id,
        });
        continue;
      }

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
        error: "Charge failed",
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
