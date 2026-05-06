import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SetupWizard } from "@/components/setup/SetupWizard";
import { CalendarConnect } from "@/components/setup/CalendarConnect";
import { buttonVariants } from "@/components/ui/button";

export default async function SetupCalendarPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: company } = await supabase
    .from("companies")
    .select("id, google_calendar_token, google_calendar_id")
    .eq("user_id", user.id)
    .single();

  if (!company) redirect("/signup");

  const isConnected = !!company.google_calendar_token;

  return (
    <div className="mx-auto max-w-2xl py-8 px-4">
      <SetupWizard currentStep={3} />

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Connect Calendar</h1>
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
          <Link
            href="/setup/widget"
            className={buttonVariants({ variant: "ghost" })}
          >
            Skip for now
          </Link>
          <Link href="/setup/widget" className={buttonVariants()}>
            Continue
          </Link>
        </div>
      </div>
    </div>
  );
}
