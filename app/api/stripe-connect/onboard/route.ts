import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import {
  createExpressAccount,
  createAccountLink,
} from "@/lib/stripe-connect";

export async function POST() {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const svc = createServiceClient();
  const { data: company } = await svc
    .from("companies")
    .select("id, name, email, stripe_connect_account_id")
    .eq("id", auth.companyId)
    .single();

  if (!company) {
    return NextResponse.json({ error: "No company found" }, { status: 404 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://pestdesk.vercel.app";

  let accountId = company.stripe_connect_account_id;

  if (!accountId) {
    accountId = await createExpressAccount({
      email: company.email ?? "",
      businessName: company.name ?? "Pest Control Co",
    });

    const { error } = await svc
      .from("companies")
      .update({ stripe_connect_account_id: accountId })
      .eq("id", company.id);
    // Unsaved, the next attempt would open a second Stripe account.
    if (error) {
      console.error("[stripe-onboard] Stripe account was created but not saved:", {
        company_id: company.id,
        stripe_account_id: accountId,
        error,
      });
      return NextResponse.json({ error: "Could not start Stripe setup. Please try again." }, { status: 500 });
    }
  }

  const url = await createAccountLink(
    accountId,
    `${appUrl}/settings?stripe=refresh`,
    `${appUrl}/settings?stripe=complete`
  );

  return NextResponse.json({ url });
}
