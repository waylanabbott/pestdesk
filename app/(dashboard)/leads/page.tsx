import { LeadListClient } from "./lead-list-client";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function LeadsPage() {
  const { supabase, company } = await getCompanyForDashboard();

  const { data: leads } = await supabase
    .from("leads")
    .select("*")
    .eq("company_id", company.id)
    .not("status", "in", '("tracking","unqualified")')
    .order("created_at", { ascending: false });

  return <LeadListClient leads={leads ?? []} companyId={company.id} />;
}
