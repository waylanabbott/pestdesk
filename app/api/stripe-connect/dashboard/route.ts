import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { createLoginLink } from "@/lib/stripe-connect";

export async function POST() {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const svc = createServiceClient();
  const { data: company } = await svc
    .from("companies")
    .select("stripe_connect_account_id")
    .eq("id", auth.companyId)
    .single();

  if (!company?.stripe_connect_account_id) {
    return NextResponse.json(
      { error: "Stripe not connected" },
      { status: 400 }
    );
  }

  const url = await createLoginLink(company.stripe_connect_account_id);
  return NextResponse.json({ url });
}
