import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getAccountStatus } from "@/lib/stripe-connect";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: company } = await supabase
    .from("companies")
    .select("id, stripe_connect_account_id, stripe_connect_charges_enabled, stripe_connect_payouts_enabled")
    .eq("user_id", user.id)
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
    const service = createServiceClient();
    await service
      .from("companies")
      .update({
        stripe_connect_charges_enabled: status.chargesEnabled,
        stripe_connect_payouts_enabled: status.payoutsEnabled,
      })
      .eq("id", company.id);
  }

  return NextResponse.json({
    connected: true,
    ...status,
  });
}
