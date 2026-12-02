import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { requireVerifiedEmail } from "@/lib/email-verification";
import { getImpersonatedCompanyId, isAdminUser } from "@/lib/admin";
import { chargeCustomer } from "@/lib/stripe-connect";
import { getAutopayDue } from "@/lib/autopay";

export async function POST(request: Request) {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const unverified = await requireVerifiedEmail(auth.companyId);
  if (unverified) return unverified;

  // Block admin impersonation for payment operations
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user && isAdminUser(user) && await getImpersonatedCompanyId()) {
    return NextResponse.json({ error: "Payment operations are not available during admin impersonation" }, { status: 403 });
  }

  // The confirmation the user saw. If what is due has changed since, nothing
  // is charged and they are asked to look again.
  const body = await request.json().catch(() => ({}));
  if (!body.confirm || typeof body.expected_count !== "number" || typeof body.expected_total !== "number") {
    return NextResponse.json(
      { error: "Requires { confirm: true, expected_count, expected_total } to proceed" },
      { status: 400 }
    );
  }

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

  // The same list the AutoPay tab shows: due invoices of autopay customers
  // with a usable card (lib/autopay.ts).
  let due: Awaited<ReturnType<typeof getAutopayDue>>;
  try {
    due = await getAutopayDue(svc, auth.companyId);
  } catch (err) {
    console.error("[charge-all] Loading due invoices failed:", err);
    return NextResponse.json({ error: "Could not load the invoices to charge. Nothing was charged." }, { status: 500 });
  }

  if (
    due.summary.invoiceCount !== body.expected_count ||
    Math.round(due.summary.totalReady * 100) !== Math.round(body.expected_total * 100)
  ) {
    return NextResponse.json(
      { error: "The invoices due have changed since this page loaded. Nothing was charged. Review the list and try again." },
      { status: 409 }
    );
  }

  const results: Array<{
    invoice_id: string;
    invoice_number: string;
    customer_name: string;
    amount: number;
    status: "charged" | "failed";
    error?: string;
    payment_intent_id?: string;
  }> = [];

  let charged = 0;
  let failed = 0;
  let totalCollected = 0;

  const toCharge = due.customers
    .filter((c) => c.charge_status === "will_charge")
    .flatMap((customer) => customer.invoices.map((inv) => ({ customer, inv })));

  for (const { customer, inv } of toCharge) {
    const balance = inv.balance;

    try {
      const intent = await chargeCustomer(
        customer.stripe_customer_id!,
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
      console.error("[charge-all] Charge failed for invoice", inv.id, err);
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
    total_collected: totalCollected,
    results,
  });
}
