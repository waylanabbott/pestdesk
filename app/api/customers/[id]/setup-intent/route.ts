import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  createSetupIntent,
  ensureStripeCustomer,
  isConnectConfigured,
} from "@/lib/stripe-connect";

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
      .select("*")
      .eq("id", customerId)
      .single();

    if (!customer)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    let stripeCustomerId = customer.stripe_customer_id;

    if (!stripeCustomerId) {
      const stripeCustomer = await ensureStripeCustomer({
        email: customer.email || undefined,
        name: `${customer.first_name} ${customer.last_name}`,
        phone: customer.phone || undefined,
      });
      stripeCustomerId = stripeCustomer.id;

      await supabase
        .from("customers")
        .update({
          stripe_customer_id: stripeCustomerId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", customerId);
    }

    const setupIntent = await createSetupIntent(stripeCustomerId);

    return NextResponse.json({
      clientSecret: setupIntent.client_secret,
      stripeCustomerId,
    });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
