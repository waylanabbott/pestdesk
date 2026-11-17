import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

export async function GET() {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data } = await db
      .from("tech_licenses")
      .select("*")
      .eq("company_id", auth.companyId)
      .order("technician_name");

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

    if (!body.technician_name?.trim() || !body.license_number?.trim())
      return NextResponse.json(
        { error: "technician_name and license_number required" },
        { status: 400 }
      );

    if (!body.state)
      return NextResponse.json({ error: "State is required" }, { status: 400 });

    const { data, error } = await db
      .from("tech_licenses")
      .insert({
        company_id: auth.companyId,
        technician_name: body.technician_name,
        license_number: body.license_number,
        license_type: body.license_type || "Certified Applicator",
        state: body.state,
        issued_date: body.issued_date || null,
        expiration_date: body.expiration_date || null,
        status: body.status || "active",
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
