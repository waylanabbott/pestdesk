import { redirect } from "next/navigation";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function SetupPage() {
  const { supabase, company } = await getCompanyForDashboard();

  // Route to the first incomplete step
  if (!company.ai_name) {
    redirect("/setup/persona");
  }

  const { count: servicesCount } = await supabase
    .from("services")
    .select("id", { count: "exact", head: true })
    .eq("company_id", company.id);

  if (!servicesCount || servicesCount === 0) {
    redirect("/setup/services");
  }

  if (!company.google_calendar_token) {
    redirect("/setup/calendar");
  }

  if (!company.onboarding_complete) {
    redirect("/setup/widget");
  }

  redirect("/dashboard");
}
