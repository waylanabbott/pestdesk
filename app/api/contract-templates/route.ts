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

export async function GET() {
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

    const db = isAdminEmail(user.email ?? "") ? createServiceClient() : supabase;

    const { data } = await db
      .from("contract_templates")
      .select("*")
      .eq("company_id", companyId)
      .order("name");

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

    const companyId = await getCompanyId(supabase, user.id, user.email ?? undefined);
    if (!companyId)
      return NextResponse.json({ error: "No company" }, { status: 403 });

    const body = await request.json();

    const variableMatches = (body.body_template || "").match(/\{\{(\w+)\}\}/g) || [];
    const variables = [...new Set(variableMatches.map((m: string) => m.slice(2, -2)))];

    const db = isAdminEmail(user.email ?? "") ? createServiceClient() : supabase;

    const { data, error } = await db
      .from("contract_templates")
      .insert({
        company_id: companyId,
        name: body.name || "Untitled Template",
        body_template: body.body_template || "",
        variables,
        is_default: body.is_default ?? false,
      })
      .select()
      .single();

    if (error)
      return NextResponse.json({ error: error.message || "Insert failed" }, { status: 500 });

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
