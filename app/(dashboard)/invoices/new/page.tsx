import { getCompanyForDashboard } from "@/lib/admin";
import { NewInvoiceForm } from "@/components/invoices/new-invoice-form";

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ customer_id?: string }>;
}) {
  const { supabase, company } = await getCompanyForDashboard();
  const params = await searchParams;

  const { data: customers } = await supabase
    .from("customers")
    .select("id, first_name, last_name, email, phone")
    .eq("company_id", company.id)
    .eq("status", "active")
    .order("first_name");

  const { data: services } = await supabase
    .from("services")
    .select("id, name, base_price")
    .eq("company_id", company.id)
    .order("name");

  return (
    <NewInvoiceForm
      customers={customers ?? []}
      services={services ?? []}
      preselectedCustomerId={params.customer_id}
    />
  );
}
