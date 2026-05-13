import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createSetupIntent, ensureStripeCustomer } from "@/lib/stripe-connect";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: customerId } = await params;
  try {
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
      return NextResponse.json({ error: "No company" }, { status: 400 });

    const { data: customer } = await supabase
      .from("customers")
      .select("*")
      .eq("id", customerId)
      .eq("company_id", company.id)
      .single();

    if (!customer)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const connectedAccountId = company.stripe_connect_account_id;
    if (!connectedAccountId) {
      return NextResponse.json(
        { error: "Connect Stripe in Settings to accept payments" },
        { status: 400 }
      );
    }

    let stripeCustomerId = customer.stripe_customer_id;

    if (!stripeCustomerId) {
      const stripeCustomer = await ensureStripeCustomer(
        {
          email: customer.email || undefined,
          name: `${customer.first_name} ${customer.last_name}`,
          phone: customer.phone || undefined,
        },
        connectedAccountId
      );
      stripeCustomerId = stripeCustomer.id;

      await supabase
        .from("customers")
        .update({
          stripe_customer_id: stripeCustomerId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", customerId);
    }

    const setupIntent = await createSetupIntent(
      stripeCustomerId,
      connectedAccountId
    );

    return NextResponse.json({
      clientSecret: setupIntent.client_secret,
      stripeCustomerId,
      connectedAccountId,
    });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
