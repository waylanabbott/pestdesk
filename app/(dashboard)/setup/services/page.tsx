import { SetupWizard } from "@/components/setup/SetupWizard";
import { ServicesForm } from "@/components/setup/ServicesForm";
import { TechniciansForm } from "@/components/setup/TechniciansForm";
import { SetupBackButton } from "@/components/setup/SetupNav";
import { Separator } from "@/components/ui/separator";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function SetupServicesPage() {
  const { supabase, company } = await getCompanyForDashboard();
  const editing = !!company.onboarding_complete;

  const [{ data: services }, { data: technicians }] = await Promise.all([
    supabase
      .from("services")
      .select("*")
      .eq("company_id", company.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("technicians")
      .select("*")
      .eq("company_id", company.id)
      .eq("active", true)
      .order("name"),
  ]);

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      {editing && <SetupBackButton />}
      {!editing && <SetupWizard currentStep={4} />}

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {editing ? "Edit Services & Pricing" : "Services & Pricing"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {editing
              ? "Update your services, prices, and billing intervals. Changes take effect immediately."
              : "Add the pest control services you offer. These will be shown to customers through the AI chat widget."}
          </p>
        </div>

        <ServicesForm
          companyId={company.id}
          initialServices={services ?? []}
          initialWebsiteUrl={company.website_url ?? ""}
          nextHref={editing ? "/setup" : "/setup/calendar"}
        />

        <Separator />

        <TechniciansForm
          companyId={company.id}
          initialTechnicians={technicians ?? []}
        />
      </div>
    </div>
  );
}
