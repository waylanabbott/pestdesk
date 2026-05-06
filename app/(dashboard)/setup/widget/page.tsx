import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SetupWizard } from "@/components/setup/SetupWizard";
import { WidgetCodeBlock } from "./WidgetCodeBlock";

export default async function SetupWidgetPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: company } = await supabase
    .from("companies")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!company) redirect("/signup");

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      <SetupWizard currentStep={4} />

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Get Your Widget Code</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Paste this snippet into your website just before the closing{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              &lt;/body&gt;
            </code>{" "}
            tag. The AI chat widget will appear in the bottom-right corner.
          </p>
        </div>

        <WidgetCodeBlock companyId={company.id} />
      </div>
    </div>
  );
}
