import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { belongsToCompany, getAuthedCompanyId } from "@/lib/api-auth";
import { syncVisitToCalendar } from "@/lib/google-calendar";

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
      .from("service_visits")
      .select("*, service:services(name)")
      .eq("customer_id", customerId)
      .eq("company_id", auth.companyId)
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
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();
    const body = await request.json();

    const idsToCheck = [
      belongsToCompany(db, "customers", customerId, auth.companyId),
      body.service_plan_id ? belongsToCompany(db, "service_plans", body.service_plan_id, auth.companyId) : true,
      body.service_id ? belongsToCompany(db, "services", body.service_id, auth.companyId) : true,
    ];
    if ((await Promise.all(idsToCheck)).includes(false))
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const planVisitExists = { error: "This plan already has a visit on that date" };

    // Same rule as generated visits: one visit per plan per date.
    if (body.service_plan_id) {
      const { data: existing, error: lookupError } = await db
        .from("service_visits")
        .select("id")
        .eq("service_plan_id", body.service_plan_id)
        .eq("scheduled_date", body.scheduled_date)
        .limit(1);
      if (lookupError) {
        console.error("Failed to check for an existing plan visit:", lookupError);
        return NextResponse.json({ error: "Failed to create" }, { status: 500 });
      }
      if (existing.length > 0) return NextResponse.json(planVisitExists, { status: 409 });
    }

    const { data, error } = await db
      .from("service_visits")
      .insert({
        company_id: auth.companyId,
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

    if (error?.code === "23505") {
      return NextResponse.json(planVisitExists, { status: 409 });
    }
    if (error) {
      console.error("Failed to create visit:", error);
      return NextResponse.json({ error: "Failed to create" }, { status: 500 });
    }

    // Sync to Google Calendar
    const { data: customer } = await db
      .from("customers")
      .select("first_name, last_name, address_line1, address_city, address_state, address_zip")
      .eq("id", customerId)
      .single();

    if (customer && data.scheduled_date) {
      const svcName = Array.isArray(data.service) ? data.service[0]?.name : data.service?.name;
      syncVisitToCalendar(auth.companyId, {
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
