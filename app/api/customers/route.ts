import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { belongsToCompany, getAuthedCompanyId } from "@/lib/api-auth";

export async function GET() {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data, error } = await db
      .from("customers")
      // Only the contracts page reads this list (name, contact, address).
      .select("id, first_name, last_name, email, phone, address_line1, address_city, address_state, address_zip")
      .eq("company_id", auth.companyId)
      .order("created_at", { ascending: false });

    if (error)
      return NextResponse.json({ error: "Failed to load" }, { status: 500 });

    return NextResponse.json(data ?? []);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const db = createServiceClient();

    if (body.lead_id && !(await belongsToCompany(db, "leads", body.lead_id, auth.companyId)))
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });

    const { data, error } = await db
      .from("customers")
      .insert({
        company_id: auth.companyId,
        first_name: body.first_name,
        last_name: body.last_name,
        email: body.email || null,
        phone: body.phone || null,
        address_line1: body.address_line1,
        address_city: body.address_city,
        address_state: body.address_state,
        address_zip: body.address_zip,
        lat: body.lat || null,
        lng: body.lng || null,
        notes: body.notes || null,
        source: body.source || "manual",
        lead_id: body.lead_id || null,
      })
      .select("id")
      .single();

    if (error) {
      console.error("Failed to create customer:", error);
      return NextResponse.json({ error: "Failed to create" }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
