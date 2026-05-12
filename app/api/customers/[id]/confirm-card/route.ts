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

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: customerId } = await params;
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

    const { data: customer } = await supabase
      .from("customers")
      .select("stripe_customer_id, company_id")
      .eq("id", customerId)
      .single();

    if (!customer)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const { data: company } = await supabase
      .from("companies")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!company || company.id !== customer.company_id)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    if (!customer.stripe_customer_id) {
      return NextResponse.json(
        { error: "No Stripe customer" },
        { status: 400 }
      );
    }

    const stripe = getStripe();
    const paymentMethods = await stripe.paymentMethods.list({
      customer: customer.stripe_customer_id,
      type: "card",
    });

    if (!paymentMethods.data.length) {
      return NextResponse.json(
        { error: "No payment method found" },
        { status: 404 }
      );
    }

    const pm = paymentMethods.data[0];
    const card = pm.card!;

    const { data: updated, error } = await supabase
      .from("customers")
      .update({
        card_on_file: true,
        card_last4: card.last4,
        card_brand: card.brand,
        card_exp_month: card.exp_month,
        card_exp_year: card.exp_year,
        updated_at: new Date().toISOString(),
      })
      .eq("id", customerId)
      .select()
      .single();

    if (error)
      return NextResponse.json({ error: "Update failed" }, { status: 500 });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
