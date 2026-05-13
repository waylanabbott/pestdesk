import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncVisitToCalendar } from "@/lib/google-calendar";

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
      .from("service_visits")
      .select("*, service:services(name)")
      .eq("customer_id", customerId)
      .eq("company_id", companyId)
      .order("scheduled_date", { ascending: false });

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
      .from("service_visits")
      .insert({
        company_id: companyId,
        customer_id: customerId,
        service_plan_id: body.service_plan_id || null,
        service_id: body.service_id || null,
        assigned_tech: body.assigned_tech || null,
        scheduled_date: body.scheduled_date,
        scheduled_time_slot: body.scheduled_time_slot || null,
        amount_charged: body.amount_charged || null,
      })
      .select("*, service:services(name)")
      .single();

    if (error) {
      console.error("Failed to create visit:", error);
      return NextResponse.json({ error: "Failed to create" }, { status: 500 });
    }

    // Sync to Google Calendar
    const { data: customer } = await supabase
      .from("customers")
      .select("first_name, last_name, address_line1, address_city, address_state, address_zip")
      .eq("id", customerId)
      .single();

    if (customer && data.scheduled_date) {
      const svcName = Array.isArray(data.service) ? data.service[0]?.name : data.service?.name;
      syncVisitToCalendar(companyId, {
        id: data.id,
        scheduled_date: data.scheduled_date,
        scheduled_time_slot: data.scheduled_time_slot,
        customer_name: `${customer.first_name} ${customer.last_name}`,
        service_name: svcName ?? "Service Visit",
        address: `${customer.address_line1}, ${customer.address_city}, ${customer.address_state} ${customer.address_zip}`,
        assigned_tech: data.assigned_tech,
      }).catch((err) => console.error("[visit] Calendar sync failed:", err));
    }

    return NextResponse.json(data, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
