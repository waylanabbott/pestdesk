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

    const { data } = await supabase
      .from("routes")
      .select("*")
      .eq("company_id", companyId)
      .order("route_date", { ascending: false });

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
      .from("routes")
      .insert({
        company_id: companyId,
        name: body.name,
        assigned_tech: body.assigned_tech || null,
        route_date: body.route_date,
        stop_order: body.stop_order || [],
      })
      .select()
      .single();

    if (error) {
      console.error("Failed to create route:", error);
      return NextResponse.json({ error: "Failed to create" }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
