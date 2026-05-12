import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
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

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: company } = await supabase
      .from("companies")
      .select("id, stripe_connect_account_id")
      .eq("user_id", user.id)
      .single();

    if (!company)
      return NextResponse.json({ error: "No company" }, { status: 403 });

    if (!company.stripe_connect_account_id) {
      return NextResponse.json(
        { error: "Connect Stripe in Settings first" },
        { status: 400 }
      );
    }

    const { data: customers } = await supabase
      .from("customers")
      .select("id, stripe_customer_id")
      .eq("company_id", company.id)
      .not("stripe_customer_id", "is", null);

    if (!customers?.length) {
      return NextResponse.json({ synced: 0 });
    }

    const stripe = new Stripe(key, { apiVersion: "2026-04-22.dahlia" });
    let synced = 0;

    for (const cust of customers) {
      try {
        const paymentMethods = await stripe.paymentMethods.list(
          { customer: cust.stripe_customer_id!, type: "card" },
          { stripeAccount: company.stripe_connect_account_id }
        );

        if (!paymentMethods.data.length) continue;

        const pm = paymentMethods.data[0];
        const card = pm.card!;

        await supabase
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

        synced++;
      } catch {
        // Skip individual failures
      }
    }

    return NextResponse.json({ synced, total: customers.length });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
