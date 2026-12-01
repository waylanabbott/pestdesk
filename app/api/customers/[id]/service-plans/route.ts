import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { belongsToCompany, getAuthedCompanyId } from "@/lib/api-auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: customerId } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data: customer } = await db
      .from("customers")
      .select("id")
      .eq("id", customerId)
      .eq("company_id", auth.companyId)
      .single();
    if (!customer)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const { data } = await db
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
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data: customer } = await db
      .from("customers")
      .select("id")
      .eq("id", customerId)
      .eq("company_id", auth.companyId)
      .single();
    if (!customer)
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });

    const body = await request.json();

    if (body.service_id && !(await belongsToCompany(db, "services", body.service_id, auth.companyId)))
      return NextResponse.json({ error: "Service not found" }, { status: 404 });

    const { data, error } = await db
      .from("service_plans")
      .insert({
        company_id: auth.companyId,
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
