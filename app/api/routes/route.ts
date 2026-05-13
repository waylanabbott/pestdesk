import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

export async function GET() {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data } = await db
      .from("routes")
      .select("*")
      .eq("company_id", auth.companyId)
      .order("route_date", { ascending: false });

    return NextResponse.json(data ?? []);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();
    const body = await request.json();

    const { data, error } = await db
      .from("routes")
      .insert({
        company_id: auth.companyId,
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
