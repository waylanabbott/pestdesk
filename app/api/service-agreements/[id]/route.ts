import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data } = await db
      .from("service_agreements")
      .select("*, template:contract_templates(name), customer:customers(first_name, last_name, email, phone)")
      .eq("id", id)
      .eq("company_id", auth.companyId)
      .single();

    if (!data)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    return NextResponse.json(data);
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
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();
    const body = await request.json();
    // Status moves to sent/signed only through the send and sign routes.
    if ("status" in body && !["draft", "cancelled"].includes(body.status))
      return NextResponse.json({ error: "Status can only be set to draft or cancelled" }, { status: 400 });

    const { data: current } = await db
      .from("service_agreements")
      .select("status")
      .eq("id", id)
      .eq("company_id", auth.companyId)
      .single();
    if (!current)
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (current.status === "signed")
      return NextResponse.json({ error: "A signed agreement can't be changed" }, { status: 409 });

    const allowed = [
      "title",
      "body_html",
      "status",
      "start_date",
      "end_date",
      "auto_renew",
      "cancellation_terms",
    ];

    const updates: Record<string, unknown> = {};
    for (const f of allowed) {
      if (f in body) updates[f] = body[f];
    }

    if (!Object.keys(updates).length)
      return NextResponse.json({ error: "No valid fields" }, { status: 400 });

    updates.updated_at = new Date().toISOString();

    const { data, error } = await db
      .from("service_agreements")
      .update(updates)
      .eq("id", id)
      .eq("company_id", auth.companyId)
      .neq("status", "signed") // the customer may sign between the check above and this write
      .select()
      .single();

    if (error)
      return NextResponse.json({ error: "Update failed" }, { status: 500 });

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
