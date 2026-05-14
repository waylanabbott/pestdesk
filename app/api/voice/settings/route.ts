import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

export async function POST(request: NextRequest) {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { business_phone } = await request.json();

  // Normalize phone: strip everything except digits, prepend +1 if 10 digits
  let phone = business_phone?.replace(/\D/g, "") ?? "";
  if (phone.length === 10) phone = `+1${phone}`;
  else if (phone.length === 11 && phone.startsWith("1")) phone = `+${phone}`;
  else if (phone && !phone.startsWith("+")) phone = `+${phone}`;

  const svc = createServiceClient();
  const { error } = await svc
    .from("companies")
    .update({ phone: phone || null })
    .eq("id", auth.companyId);

  if (error) {
    console.error("[voice/settings] Failed to update:", error);
    return NextResponse.json(
      { error: "Failed to save settings" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
