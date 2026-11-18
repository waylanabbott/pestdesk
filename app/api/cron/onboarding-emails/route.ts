import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendOnboardingReminder, sendGoLiveEmail } from "@/lib/resend";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const now = new Date();
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  let sent = 0;
  let failed = 0;

  // Email 2: Companies created >24h ago that haven't finished onboarding
  const { data: incomplete } = await supabase
    .from("companies")
    .select("id, name, email")
    .eq("onboarding_complete", false)
    .eq("onboarding_email_2_sent", false)
    .lte("created_at", twentyFourHoursAgo.toISOString());

  for (const company of incomplete ?? []) {
    await sendOnboardingReminder(company);
    const { error } = await supabase
      .from("companies")
      .update({ onboarding_email_2_sent: true })
      .eq("id", company.id);
    // Unmarked, this company gets the same email again on the next run.
    if (error) {
      console.error("[onboarding-emails] Email 2 sent but not recorded:", { company_id: company.id, error });
      failed++;
    }
    sent++;
  }

  // Email 3: Companies that completed onboarding >24h ago
  const { data: completed } = await supabase
    .from("companies")
    .select("id, name, email, onboarding_completed_at")
    .eq("onboarding_complete", true)
    .eq("onboarding_email_3_sent", false)
    .not("onboarding_completed_at", "is", null);

  for (const company of completed ?? []) {
    const completedAt = new Date(company.onboarding_completed_at);
    if (completedAt <= twentyFourHoursAgo) {
      await sendGoLiveEmail(company);
      const { error } = await supabase
        .from("companies")
        .update({ onboarding_email_3_sent: true })
        .eq("id", company.id);
      if (error) {
        console.error("[onboarding-emails] Email 3 sent but not recorded:", { company_id: company.id, error });
        failed++;
      }
      sent++;
    }
  }

  return NextResponse.json({ ok: failed === 0, sent, failed });
}
