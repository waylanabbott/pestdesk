import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const allowed = [
      "name",
      "active_ingredient",
      "epa_number",
      "barcode_value",
      "category",
      "unit",
      "cost_per_unit",
      "active",
      "manufacturer",
      "sds_link",
      "label_link",
      "default_dilution_rate",
      "application_method",
    ];

    const updates: Record<string, unknown> = {};
    for (const f of allowed) {
      if (f in body) updates[f] = body[f];
    }
    if (!Object.keys(updates).length)
      return NextResponse.json({ error: "No valid fields" }, { status: 400 });

    updates.updated_at = new Date().toISOString();

    const db = createServiceClient();

    const { data, error } = await db
      .from("products")
      .update(updates)
      .eq("id", id)
      .eq("company_id", auth.companyId)
      .select()
      .single();

    if (error)
      return NextResponse.json({ error: "Update failed" }, { status: 500 });

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { error } = await db
      .from("products")
      .delete()
      .eq("id", id)
      .eq("company_id", auth.companyId);

    if (error)
      return NextResponse.json({ error: "Delete failed" }, { status: 500 });

    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
