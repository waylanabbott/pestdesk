import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { requireVerifiedEmail } from "@/lib/email-verification";
import { autoSendContract } from "@/lib/contracts";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: leadId } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const unverified = await requireVerifiedEmail(auth.companyId);
    if (unverified) return unverified;

    const svc = createServiceClient();

    const body = await request.json().catch(() => ({}));
    const templateId = body.template_id;

    const { data: lead } = await svc
      .from("leads")
      .select("*")
      .eq("id", leadId)
      .eq("company_id", auth.companyId)
      .single();

    if (!lead)
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });

    let customerId: string | null = null;
    const { data: existingCustomer } = await svc
      .from("customers")
      .select("id")
      .eq("company_id", auth.companyId)
      .eq("lead_id", leadId)
      .maybeSingle();

    if (existingCustomer) {
      customerId = existingCustomer.id;
    } else {
      const parts = (lead.homeowner_name || "Customer").split(" ");
      const { data: newCustomer, error: customerError } = await svc
        .from("customers")
        .insert({
          company_id: auth.companyId,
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
      if (customerError) console.error("[send-contract] Creating the customer failed:", customerError);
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
      const { data: service } = await svc
        .from("services")
        .select("name")
        .eq("id", lead.quoted_service_id)
        .single();
      serviceName = service?.name || "";
    }

    const result = await autoSendContract({
      companyId: auth.companyId,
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
