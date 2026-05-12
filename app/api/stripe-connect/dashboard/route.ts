import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createLoginLink } from "@/lib/stripe-connect";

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
    .select("stripe_connect_account_id")
    .eq("user_id", user.id)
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
