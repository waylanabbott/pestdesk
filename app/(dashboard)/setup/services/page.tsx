import { SetupWizard } from "@/components/setup/SetupWizard";
import { ServicesForm } from "@/components/setup/ServicesForm";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function SetupServicesPage() {
  const { supabase, company } = await getCompanyForDashboard();

  const { data: services } = await supabase
    .from("services")
    .select("*")
    .eq("company_id", company.id)
    .order("created_at", { ascending: true });

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      <SetupWizard currentStep={2} />

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Services & Pricing</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Add the pest control services you offer. These will be shown to
            customers through the AI chat widget.
          </p>
        </div>

        <ServicesForm
          companyId={company.id}
          initialServices={services ?? []}
          initialWebsiteUrl={company.website_url ?? ""}
          nextHref="/setup/calendar"
        />
      </div>
    </div>
  );
}
