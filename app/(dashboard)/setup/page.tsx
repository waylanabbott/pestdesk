import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function SetupPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: company } = await supabase
    .from("companies")
    .select("id, onboarding_complete, google_calendar_token, ai_name")
    .eq("user_id", user.id)
    .single();

  if (!company) redirect("/signup");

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
