import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { getImpersonatedCompanyId, isAdminEmail } from "@/lib/admin";
import Stripe from "stripe";

export async function POST() {
  try {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      return NextResponse.json(
        { error: "Stripe not configured" },
        { status: 503 }
      );
    }

    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Block admin impersonation for payment operations
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user && isAdminEmail(user.email) && await getImpersonatedCompanyId()) {
      return NextResponse.json({ error: "Payment operations are not available during admin impersonation" }, { status: 403 });
    }

    const svc = createServiceClient();

    const { data: company } = await svc
      .from("companies")
      .select("id, stripe_connect_account_id")
      .eq("id", auth.companyId)
      .single();

    if (!company)
      return NextResponse.json({ error: "No company" }, { status: 403 });

    if (!company.stripe_connect_account_id) {
      return NextResponse.json(
        { error: "Connect Stripe in Settings first" },
        { status: 400 }
      );
    }

    const { data: customers } = await svc
      .from("customers")
      .select("id, stripe_customer_id")
      .eq("company_id", company.id)
      .not("stripe_customer_id", "is", null);

    if (!customers?.length) {
      return NextResponse.json({ synced: 0 });
    }

    const stripe = new Stripe(key, { apiVersion: "2026-04-22.dahlia" });
    let synced = 0;
    let failed = 0;

    for (const cust of customers) {
      try {
        const paymentMethods = await stripe.paymentMethods.list(
          { customer: cust.stripe_customer_id!, type: "card" },
          { stripeAccount: company.stripe_connect_account_id }
        );

        if (!paymentMethods.data.length) continue;

        const pm = paymentMethods.data[0];
        const card = pm.card!;

        const { error: saveError } = await svc
          .from("customers")
          .update({
            card_on_file: true,
            card_last4: card.last4,
            card_brand: card.brand,
            card_exp_month: card.exp_month,
            card_exp_year: card.exp_year,
            updated_at: new Date().toISOString(),
          })
          .eq("id", cust.id);
        if (saveError) throw saveError;

        synced++;
      } catch (err) {
        // One customer failing does not stop the rest, but it is counted.
        console.error("[sync-cards] Customer was not synced:", { customer_id: cust.id, error: err });
        failed++;
      }
    }

    return NextResponse.json({ synced, failed, total: customers.length });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
