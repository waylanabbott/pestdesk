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
  const { id } = await params;
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: customer } = await supabase
      .from("customers")
      .select("*")
      .eq("id", id)
      .single();

    if (!customer)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const companyId = await getCompanyId(supabase, user.id);
    if (!companyId || companyId !== customer.company_id)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const [{ data: plans }, { data: visits }] = await Promise.all([
      supabase
        .from("service_plans")
        .select("*, service:services(name)")
        .eq("customer_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("service_visits")
        .select("*, service:services(name)")
        .eq("customer_id", id)
        .order("scheduled_date", { ascending: false }),
    ]);

    return NextResponse.json({
      customer,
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
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: customer } = await supabase
      .from("customers")
      .select("company_id")
      .eq("id", id)
      .single();

    const companyId = await getCompanyId(supabase, user.id);
    if (!customer || !companyId || companyId !== customer.company_id)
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
      "card_on_file",
      "card_last4",
      "card_brand",
      "card_exp_month",
      "card_exp_year",
      "stripe_customer_id",
    ];

    const updates: Record<string, unknown> = {};
    for (const f of allowed) {
      if (f in body) updates[f] = body[f];
    }
    if (!Object.keys(updates).length)
      return NextResponse.json({ error: "No valid fields" }, { status: 400 });

    updates.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from("customers")
      .update(updates)
      .eq("id", id)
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
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: customer } = await supabase
      .from("customers")
      .select("company_id")
      .eq("id", id)
      .single();

    const companyId = await getCompanyId(supabase, user.id);
    if (!customer || !companyId || companyId !== customer.company_id)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const { error } = await supabase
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
