import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

export async function GET() {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data } = await db
      .from("products")
      .select("*")
      .eq("company_id", auth.companyId)
      .order("name");

    return NextResponse.json(data ?? []);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();
    const body = await request.json();

    const { data, error } = await db
      .from("products")
      .insert({
        company_id: auth.companyId,
        name: body.name,
        active_ingredient: body.active_ingredient || null,
        epa_number: body.epa_number || null,
        barcode_value: body.barcode_value || null,
        category: body.category || "insecticide",
        unit: body.unit || "oz",
        cost_per_unit: body.cost_per_unit ?? null,
        manufacturer: body.manufacturer || null,
        sds_link: body.sds_link || null,
        label_link: body.label_link || null,
        default_dilution_rate: body.default_dilution_rate || null,
        application_method: body.application_method || null,
      })
      .select()
      .single();

    if (error)
      return NextResponse.json({ error: "Insert failed" }, { status: 500 });

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
