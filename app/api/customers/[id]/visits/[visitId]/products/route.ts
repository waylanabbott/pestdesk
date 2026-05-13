import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function getCompanyId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
) {
  const { data } = await supabase
    .from("companies")
    .select("id")
    .eq("user_id", userId)
    .single();
  return data?.id ?? null;
}

async function verifyVisitOwnership(
  supabase: Awaited<ReturnType<typeof createClient>>,
  visitId: string,
  customerId: string,
  companyId: string
) {
  const { data } = await supabase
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
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const companyId = await getCompanyId(supabase, user.id);
    if (!companyId)
      return NextResponse.json({ error: "No company" }, { status: 400 });

    const ownsVisit = await verifyVisitOwnership(supabase, visitId, customerId, companyId);
    if (!ownsVisit)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const { data } = await supabase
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
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const companyId = await getCompanyId(supabase, user.id);
    if (!companyId)
      return NextResponse.json({ error: "No company" }, { status: 400 });

    const ownsVisit = await verifyVisitOwnership(supabase, visitId, customerId, companyId);
    if (!ownsVisit)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const body = await request.json();

    if (!body.product_id)
      return NextResponse.json(
        { error: "product_id required" },
        { status: 400 }
      );

    const { data, error } = await supabase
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
