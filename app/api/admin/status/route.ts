import { createClient } from "@/lib/supabase/server";
import { isAdminEmail, getImpersonatedCompanyId } from "@/lib/admin";
import { NextResponse } from "next/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return NextResponse.json({ admin: false });
  }

  const impersonatingId = await getImpersonatedCompanyId();
  let impersonatingName: string | null = null;

  let impersonatingLogo: string | null = null;

  if (impersonatingId) {
    const { data } = await supabase
      .from("companies")
      .select("name, logo_url")
      .eq("id", impersonatingId)
      .single();
    impersonatingName = data?.name ?? null;
    impersonatingLogo = data?.logo_url ?? null;
  }

  return NextResponse.json({
    admin: true,
    impersonatingId,
    impersonatingName,
    impersonatingLogo,
  });
}
