import { NextResponse } from "next/server";
import { TEMPLATE_COLUMNS } from "@/lib/response-columns";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

export async function GET() {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data } = await db
      .from("contract_templates")
      .select(TEMPLATE_COLUMNS)
      .eq("company_id", auth.companyId)
      .order("name");

    return NextResponse.json(data ?? []);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();

    const variableMatches = (body.body_template || "").match(/\{\{(\w+)\}\}/g) || [];
    const variables = [...new Set(variableMatches.map((m: string) => m.slice(2, -2)))];

    const db = createServiceClient();

    const { data, error } = await db
      .from("contract_templates")
      .insert({
        company_id: auth.companyId,
        name: body.name || "Untitled Template",
        body_template: body.body_template || "",
        variables,
        is_default: body.is_default ?? false,
      })
      .select(TEMPLATE_COLUMNS)
      .single();

    if (error)
      return NextResponse.json({ error: "Insert failed" }, { status: 500 });

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
