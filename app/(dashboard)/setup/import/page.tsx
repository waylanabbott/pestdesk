import { SetupWizard } from "@/components/setup/SetupWizard";
import { ImportBusiness } from "@/components/setup/ImportBusiness";
import { SetupBackButton, SetupBottomNav } from "@/components/setup/SetupNav";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function SetupImportPage() {
  const { company } = await getCompanyForDashboard();
  const editing = !!company.onboarding_complete;

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      {editing && <SetupBackButton />}
      {!editing && <SetupWizard currentStep={2} />}

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {editing ? "Import Business Info" : "Import Your Business"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {editing
              ? "Re-import your business info from Google or your website."
              : "Connect your Google Business Profile or scan your website to auto-fill your services, hours, and service area. You can skip this and enter everything manually."}
          </p>
        </div>

        <ImportBusiness
          companyId={company.id}
          hasGBP={!!company.gbp_token}
          hasWebsite={!!company.website_url}
          websiteUrl={company.website_url ?? null}
        />

        <SetupBottomNav
          editing={editing}
          backHref="/setup/profile"
          backLabel="Back"
          skipHref="/setup/persona"
          nextHref="/setup/persona"
        />
      </div>
    </div>
  );
}
