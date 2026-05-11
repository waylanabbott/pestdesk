import { getCompanyForDashboard } from "@/lib/admin";
import { NewCustomerForm } from "@/components/customers/new-customer-form";

export default async function NewCustomerPage() {
  const { supabase, company } = await getCompanyForDashboard();

  const { data: leads } = await supabase
    .from("leads")
    .select("id, homeowner_name, homeowner_phone, homeowner_email, address")
    .eq("company_id", company.id)
    .eq("status", "booked")
    .order("created_at", { ascending: false });

  const { data: existingCustomerLeadIds } = await supabase
    .from("customers")
    .select("lead_id")
    .eq("company_id", company.id)
    .not("lead_id", "is", null);

  const usedLeadIds = new Set(
    (existingCustomerLeadIds ?? []).map((c) => c.lead_id)
  );
  const availableLeads = (leads ?? []).filter((l) => !usedLeadIds.has(l.id));

  return (
    <NewCustomerForm
      companyId={company.id}
      availableLeads={availableLeads}
      companyDefaults={{
        city: company.address_city ?? "",
        state: company.address_state ?? "",
      }}
    />
  );
}
