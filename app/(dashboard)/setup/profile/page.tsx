import { SetupWizard } from "@/components/setup/SetupWizard";
import { BusinessProfileForm } from "@/components/setup/BusinessProfileForm";
import { SetupBackButton, SetupBottomNav } from "@/components/setup/SetupNav";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function SetupProfilePage() {
  const { company } = await getCompanyForDashboard();
  const editing = !!company.onboarding_complete;

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      {editing && <SetupBackButton />}
      {!editing && <SetupWizard currentStep={1} />}

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {editing ? "Edit Business Profile" : "Your Business Profile"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {editing
              ? "Update your business contact info, address, and defaults."
              : "Tell us about your business. This info shows up on invoices, pre-fills customer forms, and powers scheduling."}
          </p>
        </div>

        <BusinessProfileForm
          companyId={company.id}
          initialValues={{
            phone: company.phone ?? "",
            address_line1: company.address_line1 ?? "",
            address_city: company.address_city ?? "",
            address_state: company.address_state ?? "",
            address_zip: company.address_zip ?? "",
            timezone: company.timezone ?? "America/Los_Angeles",
            default_tax_rate: company.default_tax_rate
              ? String(company.default_tax_rate)
              : "",
          }}
          nextHref={editing ? undefined : "/setup/import"}
        />

        {editing && (
          <SetupBottomNav editing={editing} />
        )}
      </div>
    </div>
  );
}
