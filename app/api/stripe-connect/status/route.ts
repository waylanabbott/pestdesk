import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { getAccountStatus } from "@/lib/stripe-connect";

export async function GET() {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const svc = createServiceClient();
  const { data: company } = await svc
    .from("companies")
    .select("id, stripe_connect_account_id, stripe_connect_charges_enabled, stripe_connect_payouts_enabled")
    .eq("id", auth.companyId)
    .single();

  if (!company) {
    return NextResponse.json({ error: "No company found" }, { status: 404 });
  }

  if (!company.stripe_connect_account_id) {
    return NextResponse.json({
      connected: false,
      chargesEnabled: false,
      payoutsEnabled: false,
      detailsSubmitted: false,
    });
  }

  const status = await getAccountStatus(company.stripe_connect_account_id);

  if (
    status.chargesEnabled !== company.stripe_connect_charges_enabled ||
    status.payoutsEnabled !== company.stripe_connect_payouts_enabled
  ) {
    const { error } = await svc
      .from("companies")
      .update({
        stripe_connect_charges_enabled: status.chargesEnabled,
        stripe_connect_payouts_enabled: status.payoutsEnabled,
      })
      .eq("id", company.id);
    if (error) {
      console.error("[stripe-status] Saving the Stripe status failed:", error);
      return NextResponse.json({ error: "Could not save the Stripe status" }, { status: 500 });
    }
  }

  return NextResponse.json({
    connected: true,
    ...status,
  });
}
