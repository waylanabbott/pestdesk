import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { requireVerifiedEmail } from "@/lib/email-verification";
import { createCheckoutSession, PlanKey } from "@/lib/stripe";

export async function POST(request: NextRequest) {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const unverified = await requireVerifiedEmail(auth.companyId);
  if (unverified) return unverified;

  const svc = createServiceClient();
  const { data: company } = await svc
    .from("companies")
    .select("id, email, stripe_customer_id")
    .eq("id", auth.companyId)
    .single();

  if (!company) {
    return NextResponse.json({ error: "No company found" }, { status: 404 });
  }

  const body = await request.json();
  const plan = body.plan as PlanKey;

  if (!plan || !["starter", "pro", "business"].includes(plan)) {
    return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json(
      { error: "Billing is not configured yet. Contact support@pestdesk.ai." },
      { status: 503 }
    );
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  try {
    const url = await createCheckoutSession({
      companyId: company.id,
      companyEmail: company.email,
      plan,
      customerId: company.stripe_customer_id ?? undefined,
      successUrl: `${appUrl}/dashboard?upgraded=${plan}`,
      cancelUrl: `${appUrl}/pricing`,
    });

    if (!url) {
      return NextResponse.json(
        { error: "Failed to create checkout session — check that Stripe price IDs are configured" },
        { status: 500 }
      );
    }

    return NextResponse.json({ url });
  } catch (err) {
    console.error("Stripe checkout error:", err);
    return NextResponse.json(
      { error: "Billing error" },
      { status: 500 }
    );
  }
}
