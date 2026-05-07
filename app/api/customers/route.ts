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

export async function GET() {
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

    const { data, error } = await supabase
      .from("customers")
      .select(
        `*, service_plans(id, interval, next_service_date, status, service:services(name))`
      )
      .eq("company_id", companyId)
      .order("created_at", { ascending: false });

    if (error)
      return NextResponse.json({ error: "Failed to load" }, { status: 500 });

    return NextResponse.json(data ?? []);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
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
      .from("customers")
      .insert({
        company_id: companyId,
        first_name: body.first_name,
        last_name: body.last_name,
        email: body.email || null,
        phone: body.phone || null,
        address_line1: body.address_line1,
        address_city: body.address_city,
        address_state: body.address_state,
        address_zip: body.address_zip,
        lat: body.lat || null,
        lng: body.lng || null,
        notes: body.notes || null,
        source: body.source || "manual",
        lead_id: body.lead_id || null,
      })
      .select()
      .single();

    if (error) {
      console.error("Failed to create customer:", error);
      return NextResponse.json({ error: "Failed to create" }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
