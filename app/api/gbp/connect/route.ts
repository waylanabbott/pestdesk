import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getGBPAuthUrl } from "@/lib/google-business";

export async function GET() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(
      new URL("/login", process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000")
    );
  }

  const { data: company, error } = await supabase
    .from("companies")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (error || !company) {
    return NextResponse.json({ error: "Company not found" }, { status: 404 });
  }

  const authUrl = getGBPAuthUrl(company.id);
  return NextResponse.redirect(authUrl);
}
