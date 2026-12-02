import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCompanyForDashboard } from "@/lib/admin";
import { CustomerDetail } from "@/components/customers/customer-detail";
import { decryptNullable } from "@/lib/crypto";
import { CUSTOMER_DETAIL_COLUMNS } from "@/lib/response-columns";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, company } = await getCompanyForDashboard();

  const { data: customer } = await supabase
    .from("customers")
    .select(CUSTOMER_DETAIL_COLUMNS)
    .eq("id", id)
    .single();

  if (!customer || customer.company_id !== company.id) {
    redirect("/customers");
  }

  const [{ data: plans }, { data: visits }, { data: services }] =
    await Promise.all([
      supabase
        .from("service_plans")
        .select("*, service:services(name)")
        .eq("customer_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("service_visits")
        .select("*, service:services(name)")
        .eq("customer_id", id)
        .order("scheduled_date", { ascending: false }),
      supabase
        .from("services")
        .select("id, name, base_price, recurring_price, is_recurring")
        .eq("company_id", company.id)
        .eq("active", true)
        .order("name"),
    ]);

  return (
    <CustomerDetail
      customer={{ ...customer, access_notes: decryptNullable(customer.access_notes) }}
      plans={plans ?? []}
      visits={visits ?? []}
      services={services ?? []}
    />
  );
}
