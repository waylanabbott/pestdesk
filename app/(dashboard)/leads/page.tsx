import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { LeadListClient } from "./lead-list-client";

export default async function LeadsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", user.id)
    .single();

  if (!profile?.company_id) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-20">
        <p className="text-muted-foreground">
          No company found. Please complete setup first.
        </p>
      </div>
    );
  }

  const { data: leads } = await supabase
    .from("leads")
    .select("*")
    .eq("company_id", profile.company_id)
    .order("created_at", { ascending: false });

  return <LeadListClient leads={leads ?? []} />;
}
