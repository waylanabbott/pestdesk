import { SetupWizard } from "@/components/setup/SetupWizard";
import { PersonaForm } from "@/components/setup/PersonaForm";
import { SetupBackButton, SetupBottomNav } from "@/components/setup/SetupNav";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function SetupPersonaPage() {
  const { company } = await getCompanyForDashboard();
  const editing = !!company.onboarding_complete;

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      {editing && <SetupBackButton />}
      {!editing && <SetupWizard currentStep={3} />}

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {editing ? "Edit AI Persona" : "Customize Your AI"}
          </h1>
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
            ai_avatar_url: company.ai_avatar_url ?? "",
          }}
        />

        <SetupBottomNav
          editing={editing}
          backHref="/setup/import"
          backLabel="Back"
          nextHref="/setup/services"
        />
      </div>
    </div>
  );
}
