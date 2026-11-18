import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { getImpersonatedCompanyId, isAdminEmail } from "@/lib/admin";
import { createSetupIntent, ensureStripeCustomer } from "@/lib/stripe-connect";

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

      const { error: saveError } = await svc
        .from("customers")
        .update({
          stripe_customer_id: stripeCustomerId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", customerId);
      // A card saved to a Stripe customer we have no record of could never be charged.
      if (saveError) {
        console.error("[setup-intent] Stripe customer was not saved:", {
          customer_id: customerId,
          stripe_customer_id: stripeCustomerId,
          error: saveError,
        });
        return NextResponse.json({ error: "Could not start card setup. Please try again." }, { status: 500 });
      }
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
