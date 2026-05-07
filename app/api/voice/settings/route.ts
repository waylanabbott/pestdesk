import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { company_id, business_phone } = await request.json();

  if (!company_id) {
    return NextResponse.json(
      { error: "company_id required" },
      { status: 400 }
    );
  }

  // Verify ownership
  const { data: company } = await supabase
    .from("companies")
    .select("id")
    .eq("id", company_id)
    .eq("user_id", user.id)
    .single();

  if (!company) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Normalize phone: strip everything except digits, prepend +1 if 10 digits
  let phone = business_phone?.replace(/\D/g, "") ?? "";
  if (phone.length === 10) phone = `+1${phone}`;
  else if (phone.length === 11 && phone.startsWith("1")) phone = `+${phone}`;
  else if (phone && !phone.startsWith("+")) phone = `+${phone}`;

  const { error } = await supabase
    .from("companies")
    .update({ phone: phone || null })
    .eq("id", company_id);

  if (error) {
    console.error("[voice/settings] Failed to update:", error);
    return NextResponse.json(
      { error: "Failed to save settings" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
