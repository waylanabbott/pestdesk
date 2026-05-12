import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { autoSendContract } from "@/lib/contracts";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: leadId } = await params;
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: company } = await supabase
      .from("companies")
      .select("id")
      .eq("user_id", user.id)
      .single();
    if (!company)
      return NextResponse.json({ error: "No company" }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const templateId = body.template_id;

    const { data: lead } = await supabase
      .from("leads")
      .select("*")
      .eq("id", leadId)
      .eq("company_id", company.id)
      .single();

    if (!lead)
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });

    let customerId: string | null = null;
    const { data: existingCustomer } = await supabase
      .from("customers")
      .select("id")
      .eq("company_id", company.id)
      .eq("lead_id", leadId)
      .maybeSingle();

    if (existingCustomer) {
      customerId = existingCustomer.id;
    } else {
      const parts = (lead.homeowner_name || "Customer").split(" ");
      const { data: newCustomer } = await supabase
        .from("customers")
        .insert({
          company_id: company.id,
          first_name: parts[0] || "Customer",
          last_name: parts.slice(1).join(" ") || "",
          email: lead.homeowner_email || null,
          phone: lead.homeowner_phone || null,
          address_line1: lead.address || "TBD",
          address_city: "",
          address_state: "",
          address_zip: "",
          source: "lead",
          lead_id: leadId,
        })
        .select("id")
        .single();
      customerId = newCustomer?.id ?? null;
    }

    if (!customerId) {
      return NextResponse.json(
        { error: "Could not create customer" },
        { status: 500 }
      );
    }

    let serviceName = "";
    if (lead.quoted_service_id) {
      const { data: service } = await supabase
        .from("services")
        .select("name")
        .eq("id", lead.quoted_service_id)
        .single();
      serviceName = service?.name || "";
    }

    const result = await autoSendContract({
      companyId: company.id,
      customerId,
      serviceName,
      customerPhone: lead.homeowner_phone,
      customerEmail: lead.homeowner_email,
    });

    if (!result.sent) {
      if (result.error === "no_template") {
        return NextResponse.json(
          { error: "No contract template found. Create one in Contracts first." },
          { status: 400 }
        );
      }
      if (result.error === "no_contact_info") {
        return NextResponse.json(
          { error: "No phone or email on file for this lead." },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: "Failed to send contract" },
        { status: 500 }
      );
    }

    return NextResponse.json({ sent: true, method: result.method, template: result.templateUsed });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
