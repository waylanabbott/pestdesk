import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createCheckoutSession, PlanKey } from "@/lib/stripe";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: company } = await supabase
    .from("companies")
    .select("id, email, stripe_customer_id")
    .eq("user_id", user.id)
    .single();

  if (!company) {
    return NextResponse.json({ error: "No company found" }, { status: 404 });
  }

  const body = await request.json();
  const plan = body.plan as PlanKey;

  if (!plan || !["widget", "full_site"].includes(plan)) {
    return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const url = await createCheckoutSession({
    companyId: company.id,
    companyEmail: company.email,
    plan,
    customerId: company.stripe_customer_id ?? undefined,
    successUrl: `${appUrl}/settings?billing=success`,
    cancelUrl: `${appUrl}/settings?billing=cancelled`,
  });

  if (!url) {
    return NextResponse.json(
      { error: "Failed to create checkout session" },
      { status: 500 }
    );
  }

  return NextResponse.json({ url });
}
