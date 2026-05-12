import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isConnectConfigured } from "@/lib/stripe-connect";
import Stripe from "stripe";

let _stripe: Stripe | null = null;
function getStripe(): Stripe {
  if (!_stripe) {
    _stripe = new Stripe(process.env.STRIPE_CONNECT_SECRET_KEY!, {
      apiVersion: "2026-04-22.dahlia",
    });
  }
  return _stripe;
}

export async function POST() {
  try {
    if (!isConnectConfigured()) {
      return NextResponse.json(
        { error: "Stripe Connect not configured" },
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
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!company)
      return NextResponse.json({ error: "No company" }, { status: 403 });

    const { data: customers } = await supabase
      .from("customers")
      .select("id, stripe_customer_id")
      .eq("company_id", company.id)
      .not("stripe_customer_id", "is", null);

    if (!customers?.length) {
      return NextResponse.json({ synced: 0 });
    }

    const stripe = getStripe();
    let synced = 0;

    for (const cust of customers) {
      try {
        const paymentMethods = await stripe.paymentMethods.list({
          customer: cust.stripe_customer_id!,
          type: "card",
        });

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
