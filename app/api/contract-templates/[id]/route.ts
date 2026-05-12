import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isAdminEmail, IMPERSONATE_COOKIE } from "@/lib/admin";
import { cookies } from "next/headers";

async function getCompanyId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  email?: string
) {
  if (email && isAdminEmail(email)) {
    const cookieStore = await cookies();
    const impersonatingId = cookieStore.get(IMPERSONATE_COOKIE)?.value;
    if (impersonatingId) return impersonatingId;
  }

  const { data } = await supabase
    .from("companies")
    .select("id")
    .eq("user_id", userId)
    .single();
  return data?.id ?? null;
}

function getDb(email?: string) {
  return email && isAdminEmail(email) ? createServiceClient() : null;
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

    const companyId = await getCompanyId(supabase, user.id, user.email ?? undefined);
    if (!companyId)
      return NextResponse.json({ error: "No company" }, { status: 403 });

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

    const db = getDb(user.email ?? undefined) || supabase;

    const { data, error } = await db
      .from("contract_templates")
      .update(updates)
      .eq("id", id)
      .eq("company_id", companyId)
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

    const companyId = await getCompanyId(supabase, user.id, user.email ?? undefined);
    if (!companyId)
      return NextResponse.json({ error: "No company" }, { status: 403 });

    const db = getDb(user.email ?? undefined) || supabase;

    const { error } = await db
      .from("contract_templates")
      .delete()
      .eq("id", id)
      .eq("company_id", companyId);

    if (error)
      return NextResponse.json({ error: "Delete failed" }, { status: 500 });

    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
