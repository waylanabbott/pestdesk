import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: customerId } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data: customer } = await db
      .from("customers")
      .select("id")
      .eq("id", customerId)
      .eq("company_id", auth.companyId)
      .single();
    if (!customer)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const body = await request.json();
    const { lead_id } = body;
    if (!lead_id)
      return NextResponse.json(
        { error: "lead_id required" },
        { status: 400 }
      );

    const { data: lead } = await db
      .from("leads")
      .select("*")
      .eq("id", lead_id)
      .eq("company_id", auth.companyId)
      .single();

    if (!lead)
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });

    const { data, error } = await db
      .from("customers")
      .update({
        lead_id,
        source: "lead",
        first_name:
          lead.homeowner_name?.split(" ")[0] || "Customer",
        last_name: lead.homeowner_name?.split(" ").slice(1).join(" ") || "",
        email: lead.homeowner_email || undefined,
        phone: lead.homeowner_phone || undefined,
        address_line1: lead.address || "",
        updated_at: new Date().toISOString(),
      })
      .eq("id", customerId)
      .select()
      .single();

    if (error)
      return NextResponse.json({ error: "Update failed" }, { status: 500 });

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
