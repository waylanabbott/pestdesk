import { SetupWizard } from "@/components/setup/SetupWizard";
import { WidgetCodeBlock } from "./WidgetCodeBlock";
import { CompleteSetupButton } from "./CompleteSetupButton";
import { SetupBackButton, SetupBottomNav } from "@/components/setup/SetupNav";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function SetupWidgetPage() {
  const { company, admin } = await getCompanyForDashboard();
  const editing = !!company.onboarding_complete;

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      {editing && <SetupBackButton />}
      {!editing && <SetupWizard currentStep={6} />}

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {editing ? "Widget Code" : "Get Your Widget Code"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {admin
              ? <>Paste this snippet into the client&apos;s website just before the closing{" "}
                  <code className="rounded bg-muted px-1 py-0.5 text-xs">&lt;/body&gt;</code>{" "}
                  tag. The AI chat widget will appear in the bottom-right corner.</>
              : "Your PestDesk team will install the chat widget on your website for you. No action needed here."}
          </p>
        </div>

        {admin ? (
          <WidgetCodeBlock companyId={company.id} />
        ) : (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/30 dark:text-green-200">
            Your chat widget will be set up by the PestDesk team. You&apos;ll be notified once it&apos;s live on your site.
          </div>
        )}

        {!editing && <CompleteSetupButton companyId={company.id} />}

        <SetupBottomNav
          editing={editing}
          backHref="/setup/calendar"
          backLabel="Back"
        />
      </div>
    </div>
  );
}
