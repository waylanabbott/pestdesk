import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { belongsToCompany, getAuthedCompanyId } from "@/lib/api-auth";

async function verifyVisitOwnership(
  db: ReturnType<typeof createServiceClient>,
  visitId: string,
  customerId: string,
  companyId: string
) {
  const { data } = await db
    .from("service_visits")
    .select("id")
    .eq("id", visitId)
    .eq("customer_id", customerId)
    .eq("company_id", companyId)
    .single();
  return !!data;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; visitId: string }> }
) {
  const { id: customerId, visitId } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const ownsVisit = await verifyVisitOwnership(db, visitId, customerId, auth.companyId);
    if (!ownsVisit)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const { data } = await db
      .from("visit_products")
      .select("*, product:products(id, name, epa_number, active_ingredient, unit, application_method, default_dilution_rate)")
      .eq("visit_id", visitId)
      .order("created_at");

    return NextResponse.json(data ?? []);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; visitId: string }> }
) {
  const { id: customerId, visitId } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const ownsVisit = await verifyVisitOwnership(db, visitId, customerId, auth.companyId);
    if (!ownsVisit)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const body = await request.json();

    if (!body.product_id)
      return NextResponse.json(
        { error: "product_id required" },
        { status: 400 }
      );

    if (!(await belongsToCompany(db, "products", body.product_id, auth.companyId)))
      return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const { data, error } = await db
      .from("visit_products")
      .insert({
        visit_id: visitId,
        product_id: body.product_id,
        quantity_used: body.quantity_used ?? null,
        application_location: body.application_location || null,
        dilution_rate: body.dilution_rate || null,
        target_pest: body.target_pest || null,
        notes: body.notes || null,
        application_method: body.application_method || null,
        square_footage: body.square_footage ?? null,
        undiluted_amount: body.undiluted_amount ?? null,
        unit: body.unit || null,
        target_areas: body.target_areas ?? null,
      })
      .select("*, product:products(id, name, epa_number, active_ingredient, unit, application_method, default_dilution_rate)")
      .single();

    if (error)
      return NextResponse.json({ error: "Insert failed" }, { status: 500 });

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

// DELETE ?id=<visit_products.id>: remove one logged product from the visit.
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; visitId: string }> }
) {
  const { id: customerId, visitId } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const rowId = new URL(request.url).searchParams.get("id");
    if (!rowId)
      return NextResponse.json({ error: "id required" }, { status: 400 });

    const db = createServiceClient();

    const ownsVisit = await verifyVisitOwnership(db, visitId, customerId, auth.companyId);
    if (!ownsVisit)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const { error } = await db
      .from("visit_products")
      .delete()
      .eq("id", rowId)
      .eq("visit_id", visitId);

    if (error) {
      console.error("[visit-products] Delete failed:", error);
      return NextResponse.json({ error: "Delete failed" }, { status: 500 });
    }

    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
