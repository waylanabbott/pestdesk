import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isAdminEmail, getImpersonatedCompanyId } from "@/lib/admin";

export async function DELETE() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const svc = createServiceClient();
  const admin = isAdminEmail(user.email);

  let companyId: string;

  if (admin) {
    // Admin can delete the impersonated company
    const impersonatingId = await getImpersonatedCompanyId();
    if (impersonatingId) {
      companyId = impersonatingId;
    } else {
      // Admin deleting their own company
      const { data: company } = await svc
        .from("companies")
        .select("id")
        .eq("user_id", user.id)
        .single();
      if (!company) {
        return NextResponse.json({ error: "No company found" }, { status: 404 });
      }
      companyId = company.id;
    }
  } else {
    // Regular user deletes their own company
    const { data: company } = await svc
      .from("companies")
      .select("id")
      .eq("user_id", user.id)
      .single();
    if (!company) {
      return NextResponse.json({ error: "No company found" }, { status: 404 });
    }
    companyId = company.id;
  }

  // Delete in dependency order — children first
  await svc.from("messages").delete().eq("company_id", companyId);
  await svc.from("invoice_line_items").delete().in(
    "invoice_id",
    (await svc.from("invoices").select("id").eq("company_id", companyId)).data?.map((i) => i.id) ?? []
  );
  await svc.from("invoices").delete().eq("company_id", companyId);
  await svc.from("service_visits").delete().eq("company_id", companyId);
  await svc.from("service_plans").delete().eq("company_id", companyId);
  await svc.from("appointments").delete().eq("company_id", companyId);
  await svc.from("leads").delete().eq("company_id", companyId);
  await svc.from("customers").delete().eq("company_id", companyId);
  await svc.from("route_zones").delete().eq("company_id", companyId);
  await svc.from("services").delete().eq("company_id", companyId);
  await svc.from("technicians").delete().eq("company_id", companyId);
  await svc.from("companies").delete().eq("id", companyId);

  if (!admin) {
    await supabase.auth.signOut();
  }

  return NextResponse.json({ deleted: true });
}
