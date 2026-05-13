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

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: customerId } = await params;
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

    const { data: customer } = await supabase
      .from("customers")
      .select("id")
      .eq("id", customerId)
      .eq("company_id", companyId)
      .single();
    if (!customer)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const { data } = await supabase
      .from("service_plans")
      .select("*, service:services(name)")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false });

    return NextResponse.json(data ?? []);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: customerId } = await params;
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

    const body = await request.json();

    const { data, error } = await supabase
      .from("service_plans")
      .insert({
        company_id: companyId,
        customer_id: customerId,
        service_id: body.service_id,
        interval: body.interval,
        price: body.price,
        next_service_date: body.next_service_date,
        auto_charge: body.auto_charge ?? false,
        recurrence_type: body.recurrence_type ?? "day_of_month",
        recurrence_day: body.recurrence_day ?? null,
        recurrence_week: body.recurrence_week ?? null,
        preferred_time_slot: body.preferred_time_slot ?? null,
        preferred_tech: body.preferred_tech ?? null,
      })
      .select("*, service:services(name)")
      .single();

    if (error) {
      console.error("Failed to create plan:", error);
      return NextResponse.json({ error: "Failed to create" }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
