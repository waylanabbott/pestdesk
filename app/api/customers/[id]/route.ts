import { NextResponse } from "next/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { createServiceClient } from "@/lib/supabase/server";
import { decryptNullable, encryptString } from "@/lib/crypto";
import { CUSTOMER_DETAIL_COLUMNS } from "@/lib/response-columns";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const svc = createServiceClient();
    const { data: customer } = await svc
      .from("customers")
      .select(CUSTOMER_DETAIL_COLUMNS)
      .eq("id", id)
      .eq("company_id", auth.companyId)
      .single();

    if (!customer)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const [{ data: plans }, { data: visits }] = await Promise.all([
      svc
        .from("service_plans")
        .select("*, service:services(name)")
        .eq("customer_id", id)
        .order("created_at", { ascending: false }),
      svc
        .from("service_visits")
        .select("*, service:services(name)")
        .eq("customer_id", id)
        .order("scheduled_date", { ascending: false }),
    ]);

    return NextResponse.json({
      customer: { ...customer, access_notes: decryptNullable(customer.access_notes) },
      plans: plans ?? [],
      visits: visits ?? [],
    });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const svc = createServiceClient();
    const { data: customer } = await svc
      .from("customers")
      .select("company_id")
      .eq("id", id)
      .eq("company_id", auth.companyId)
      .single();

    if (!customer)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await request.json();
    const allowed = [
      "first_name",
      "last_name",
      "email",
      "phone",
      "address_line1",
      "address_city",
      "address_state",
      "address_zip",
      "lat",
      "lng",
      "notes",
      "status",
      "access_notes",
    ];

    const updates: Record<string, unknown> = {};
    for (const f of allowed) {
      if (f in body) updates[f] = body[f];
    }
    if (!Object.keys(updates).length)
      return NextResponse.json({ error: "No valid fields" }, { status: 400 });

    if ("access_notes" in updates) {
      const notes = typeof updates.access_notes === "string" ? updates.access_notes.trim() : "";
      updates.access_notes = notes ? encryptString(notes) : null;
    }

    updates.updated_at = new Date().toISOString();

    const { data, error } = await svc
      .from("customers")
      .update(updates)
      .eq("id", id)
      .eq("company_id", auth.companyId)
      .select(CUSTOMER_DETAIL_COLUMNS)
      .single();

    if (error)
      return NextResponse.json({ error: "Update failed" }, { status: 500 });

    return NextResponse.json({ ...data, access_notes: decryptNullable(data.access_notes) });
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
    if (!auth)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const svc = createServiceClient();
    const { data: customer } = await svc
      .from("customers")
      .select("company_id")
      .eq("id", id)
      .eq("company_id", auth.companyId)
      .single();

    if (!customer)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const { error } = await svc
      .from("customers")
      .delete()
      .eq("id", id);

    if (error)
      return NextResponse.json({ error: "Delete failed" }, { status: 500 });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
