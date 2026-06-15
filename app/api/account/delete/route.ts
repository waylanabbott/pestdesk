import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isAdminEmail, getImpersonatedCompanyId } from "@/lib/admin";
import { getStripe } from "@/lib/stripe";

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
    const impersonatingId = await getImpersonatedCompanyId();
    if (impersonatingId) {
      companyId = impersonatingId;
    } else {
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

  // Fetch company record before deletion for cleanup
  const { data: companyRecord } = await svc
    .from("companies")
    .select("user_id, stripe_customer_id, stripe_subscription_id")
    .eq("id", companyId)
    .single();

  // Cancel Stripe subscription and delete customer
  if (companyRecord?.stripe_subscription_id || companyRecord?.stripe_customer_id) {
    try {
      const stripe = getStripe();
      if (companyRecord.stripe_subscription_id) {
        await stripe.subscriptions.cancel(companyRecord.stripe_subscription_id);
      }
      if (companyRecord.stripe_customer_id) {
        await stripe.customers.del(companyRecord.stripe_customer_id);
      }
    } catch (err) {
      console.error("[account-delete] Stripe cleanup failed:", err);
    }
  }

  // Delete in dependency order — children first
  await svc.from("messages").delete().eq("company_id", companyId);
  await svc.from("invoice_line_items").delete().in(
    "invoice_id",
    (await svc.from("invoices").select("id").eq("company_id", companyId)).data?.map((i) => i.id) ?? []
  );
  await svc.from("invoices").delete().eq("company_id", companyId);
  await svc.from("service_agreements").delete().eq("company_id", companyId);
  await svc.from("contract_templates").delete().eq("company_id", companyId);
  await svc.from("service_visits").delete().eq("company_id", companyId);
  await svc.from("service_plans").delete().eq("company_id", companyId);
  await svc.from("appointments").delete().eq("company_id", companyId);
  await svc.from("leads").delete().eq("company_id", companyId);
  await svc.from("customers").delete().eq("company_id", companyId);
  await svc.from("route_zones").delete().eq("company_id", companyId);
  await svc.from("services").delete().eq("company_id", companyId);
  await svc.from("technicians").delete().eq("company_id", companyId);
  await svc.from("companies").delete().eq("id", companyId);

  // Delete the auth user so the email can be reused
  if (companyRecord?.user_id) {
    try {
      await svc.auth.admin.deleteUser(companyRecord.user_id);
    } catch (err) {
      console.error("[account-delete] Auth user cleanup failed:", err);
    }
  }

  if (!admin) {
    await supabase.auth.signOut();
  }

  return NextResponse.json({ deleted: true });
}
