import Link from "next/link";
import { SetupWizard } from "@/components/setup/SetupWizard";
import { WidgetCodeBlock } from "./WidgetCodeBlock";
import { buttonVariants } from "@/components/ui/button";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function SetupWidgetPage() {
  const { company } = await getCompanyForDashboard();
  const editing = !!company.onboarding_complete;

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      {!editing && <SetupWizard currentStep={5} />}

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">
            {editing ? "Widget Code" : "Get Your Widget Code"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Paste this snippet into your website just before the closing{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              &lt;/body&gt;
            </code>{" "}
            tag. The AI chat widget will appear in the bottom-right corner.
          </p>
        </div>

        <WidgetCodeBlock companyId={company.id} />

        {editing && (
          <div className="flex justify-end pt-4">
            <Link href="/setup" className={buttonVariants({ variant: "outline" })}>
              Back to Setup
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
