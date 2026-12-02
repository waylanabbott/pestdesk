import { NextResponse } from "next/server";
import { TEMPLATE_COLUMNS } from "@/lib/response-columns";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const updates: Record<string, unknown> = {};

    if ("name" in body) updates.name = body.name;
    if ("body_template" in body) {
      updates.body_template = body.body_template;
      const matches = (body.body_template || "").match(/\{\{(\w+)\}\}/g) || [];
      updates.variables = [...new Set(matches.map((m: string) => m.slice(2, -2)))];
    }
    if ("is_default" in body) updates.is_default = body.is_default;
    if ("active" in body) updates.active = body.active;

    if (!Object.keys(updates).length)
      return NextResponse.json({ error: "No valid fields" }, { status: 400 });

    updates.updated_at = new Date().toISOString();

    const db = createServiceClient();

    const { data, error } = await db
      .from("contract_templates")
      .update(updates)
      .eq("id", id)
      .eq("company_id", auth.companyId)
      .select(TEMPLATE_COLUMNS)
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
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { error } = await db
      .from("contract_templates")
      .delete()
      .eq("id", id)
      .eq("company_id", auth.companyId);

    if (error)
      return NextResponse.json({ error: "Delete failed" }, { status: 500 });

    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
