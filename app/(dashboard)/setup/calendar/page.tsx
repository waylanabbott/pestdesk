import { SetupWizard } from "@/components/setup/SetupWizard";
import { CalendarConnect } from "@/components/setup/CalendarConnect";
import { SetupBackButton, SetupBottomNav } from "@/components/setup/SetupNav";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function SetupCalendarPage() {
  const { company } = await getCompanyForDashboard();
  const editing = !!company.onboarding_complete;
  const isConnected = !!company.google_calendar_token;

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      {editing && <SetupBackButton />}
      {!editing && <SetupWizard currentStep={5} />}

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {editing ? "Edit Calendar" : "Connect Calendar"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Let the AI widget check your real-time availability and book
            appointments on your behalf.
          </p>
        </div>

        <CalendarConnect
          companyId={company.id}
          isConnected={isConnected}
          calendarId={company.google_calendar_id}
        />

        <SetupBottomNav
          editing={editing}
          backHref="/setup/services"
          backLabel="Back"
          skipHref="/setup/widget"
          nextHref="/setup/widget"
        />
      </div>
    </div>
  );
}
