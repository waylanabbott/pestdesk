import { getCompanyForDashboard } from "@/lib/admin";
import { ScheduleClient } from "@/components/schedule/schedule-client";

export default async function SchedulePage() {
  const { supabase, company } = await getCompanyForDashboard();

  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay());
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 13);

  const { data: visits } = await supabase
    .from("service_visits")
    .select(
      `*, customer:customers(id, first_name, last_name, address_line1, address_city, phone), service:services(name)`
    )
    .eq("company_id", company.id)
    .gte("scheduled_date", startOfWeek.toISOString().split("T")[0])
    .lte("scheduled_date", endOfWeek.toISOString().split("T")[0])
    .order("scheduled_date")
    .order("scheduled_time_slot");

  const { data: customers } = await supabase
    .from("customers")
    .select("id, first_name, last_name")
    .eq("company_id", company.id)
    .eq("status", "active")
    .order("last_name");

  const { data: services } = await supabase
    .from("services")
    .select("id, name")
    .eq("company_id", company.id)
    .eq("active", true);

  return (
    <ScheduleClient
      visits={visits ?? []}
      customers={customers ?? []}
      services={services ?? []}
      companyId={company.id}
    />
  );
}
