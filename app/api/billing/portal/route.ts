import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { createPortalSession } from "@/lib/stripe";

export async function POST() {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const svc = createServiceClient();
  const { data: company } = await svc
    .from("companies")
    .select("stripe_customer_id")
    .eq("id", auth.companyId)
    .single();

  if (!company?.stripe_customer_id) {
    return NextResponse.json(
      { error: "No billing account found" },
      { status: 404 }
    );
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const url = await createPortalSession(
    company.stripe_customer_id,
    `${appUrl}/settings`
  );

  if (!url) {
    return NextResponse.json(
      { error: "Failed to create portal session" },
      { status: 500 }
    );
  }

  return NextResponse.json({ url });
}
