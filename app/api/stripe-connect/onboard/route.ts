import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/server";
import {
  createExpressAccount,
  createAccountLink,
} from "@/lib/stripe-connect";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: company } = await supabase
    .from("companies")
    .select("id, name, email, stripe_connect_account_id")
    .eq("user_id", user.id)
    .single();

  if (!company) {
    return NextResponse.json({ error: "No company found" }, { status: 404 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://pestdesk.vercel.app";

  let accountId = company.stripe_connect_account_id;

  if (!accountId) {
    accountId = await createExpressAccount({
      email: company.email ?? user.email ?? "",
      businessName: company.name ?? "Pest Control Co",
    });

    const service = createServiceClient();
    await service
      .from("companies")
      .update({ stripe_connect_account_id: accountId })
      .eq("id", company.id);
  }

  const url = await createAccountLink(
    accountId,
    `${appUrl}/settings?stripe=refresh`,
    `${appUrl}/settings?stripe=complete`
  );

  return NextResponse.json({ url });
}
