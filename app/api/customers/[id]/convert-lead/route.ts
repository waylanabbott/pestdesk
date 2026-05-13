import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function getCompanyId(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase.from("companies").select("id").eq("user_id", userId).single();
  return data?.id ?? null;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: customerId } = await params;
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
    const { lead_id } = body;
    if (!lead_id)
      return NextResponse.json(
        { error: "lead_id required" },
        { status: 400 }
      );

    const { data: lead } = await supabase
      .from("leads")
      .select("*")
      .eq("id", lead_id)
      .eq("company_id", companyId)
      .single();

    if (!lead)
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });

    const { data, error } = await supabase
      .from("customers")
      .update({
        lead_id,
        source: "lead",
        first_name:
          lead.homeowner_name?.split(" ")[0] ||
          supabase ? "Customer" : "Customer",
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
