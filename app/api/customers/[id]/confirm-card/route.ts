import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { getImpersonatedCompanyId, isAdminEmail } from "@/lib/admin";
import Stripe from "stripe";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: customerId } = await params;
  try {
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
      return NextResponse.json({ error: "No company" }, { status: 400 });

    const { data: customer } = await svc
      .from("customers")
      .select("stripe_customer_id, company_id")
      .eq("id", customerId)
      .eq("company_id", company.id)
      .single();

    if (!customer)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const connectedAccountId = company.stripe_connect_account_id;
    if (!connectedAccountId) {
      return NextResponse.json(
        { error: "Stripe not connected" },
        { status: 400 }
      );
    }

    if (!customer.stripe_customer_id) {
      return NextResponse.json(
        { error: "No Stripe customer" },
        { status: 400 }
      );
    }

    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      return NextResponse.json(
        { error: "Stripe not configured" },
        { status: 503 }
      );
    }

    const stripe = new Stripe(key, { apiVersion: "2026-04-22.dahlia" });
    const paymentMethods = await stripe.paymentMethods.list(
      { customer: customer.stripe_customer_id, type: "card" },
      { stripeAccount: connectedAccountId }
    );

    if (!paymentMethods.data.length) {
      return NextResponse.json(
        { error: "No payment method found" },
        { status: 404 }
      );
    }

    const pm = paymentMethods.data[0];
    const card = pm.card!;

    const { data: updated, error } = await svc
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
