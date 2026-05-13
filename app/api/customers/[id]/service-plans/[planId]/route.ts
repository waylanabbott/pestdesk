import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function getCompanyId(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase.from("companies").select("id").eq("user_id", userId).single();
  return data?.id ?? null;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; planId: string }> }
) {
  const { id: customerId, planId } = await params;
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

    const body = await request.json();
    const allowed = [
      "status",
      "interval",
      "price",
      "next_service_date",
      "auto_charge",
    ];

    const updates: Record<string, unknown> = {};
    for (const f of allowed) {
      if (f in body) updates[f] = body[f];
    }
    if (!Object.keys(updates).length)
      return NextResponse.json({ error: "No valid fields" }, { status: 400 });

    updates.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from("service_plans")
      .update(updates)
      .eq("id", planId)
      .eq("customer_id", customerId)
      .select("*, service:services(name)")
      .single();

    if (error)
      return NextResponse.json({ error: "Update failed" }, { status: 500 });

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
