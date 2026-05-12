import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: company } = await supabase
      .from("companies")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!company)
      return NextResponse.json({ error: "No company" }, { status: 403 });

    const barcode = request.nextUrl.searchParams.get("barcode");
    const epa = request.nextUrl.searchParams.get("epa");

    if (!barcode && !epa)
      return NextResponse.json(
        { error: "Provide barcode or epa param" },
        { status: 400 }
      );

    let query = supabase
      .from("products")
      .select("*")
      .eq("company_id", company.id);

    if (barcode) {
      query = query.eq("barcode_value", barcode);
    } else if (epa) {
      query = query.eq("epa_number", epa);
    }

    const { data } = await query.limit(1).maybeSingle();

    if (!data)
      return NextResponse.json({ found: false }, { status: 404 });

    return NextResponse.json({ found: true, product: data });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
