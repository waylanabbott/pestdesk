import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SetupWizard } from "@/components/setup/SetupWizard";
import { PersonaForm } from "@/components/setup/PersonaForm";
import { buttonVariants } from "@/components/ui/button";

export default async function SetupPersonaPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: company } = await supabase
    .from("companies")
    .select("id, name, ai_name, ai_greeting, ai_sign_off, handoff_mode")
    .eq("user_id", user.id)
    .single();

  if (!company) redirect("/signup");

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      <SetupWizard currentStep={1} />

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Customize Your AI</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Give your AI receptionist a name and personality that matches your
            business.
          </p>
        </div>

        <PersonaForm
          companyId={company.id}
          companyName={company.name}
          initialValues={{
            ai_name: company.ai_name ?? "Alex",
            ai_greeting:
              company.ai_greeting ??
              `Hi, this is Alex with ${company.name}! How can I help you today?`,
            ai_sign_off:
              company.ai_sign_off ??
              "Is there anything else I can help you with?",
            handoff_mode: company.handoff_mode ?? "rep",
          }}
        />

        <div className="flex justify-end pt-4">
          <Link href="/setup/services" className={buttonVariants()}>
            Continue
          </Link>
        </div>
      </div>
    </div>
  );
}
