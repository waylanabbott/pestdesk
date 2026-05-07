import Link from "next/link";
import { SetupWizard } from "@/components/setup/SetupWizard";
import { CalendarConnect } from "@/components/setup/CalendarConnect";
import { buttonVariants } from "@/components/ui/button";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function SetupCalendarPage() {
  const { company } = await getCompanyForDashboard();
  const editing = !!company.onboarding_complete;
  const isConnected = !!company.google_calendar_token;

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      {!editing && <SetupWizard currentStep={3} />}

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">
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

        <div className="flex items-center justify-between pt-4">
          {editing ? (
            <Link href="/setup" className={buttonVariants({ variant: "outline" })}>
              Back to Setup
            </Link>
          ) : (
            <>
              <Link
                href="/setup/widget"
                className={buttonVariants({ variant: "ghost" })}
              >
                Skip for now
              </Link>
              <Link href="/setup/widget" className={buttonVariants()}>
                Continue
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
