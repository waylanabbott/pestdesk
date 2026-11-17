import { NextRequest, NextResponse } from "next/server";
import { runReminders } from "@/lib/reminders";

// Daily reminder texts (see lib/reminders.ts).
//
//   ?dry_run=1            list who would be texted and the message, send nothing
//   ?company_id=<uuid>    limit the run to one company
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const dryRun = ["1", "true"].includes(params.get("dry_run") ?? "");

  try {
    const report = await runReminders({
      dryRun,
      companyId: params.get("company_id") ?? undefined,
    });
    return NextResponse.json({ ok: true, ...report });
  } catch (err) {
    console.error("[sms-reminders] Run failed:", err);
    return NextResponse.json({ error: "Reminder run failed" }, { status: 500 });
  }
}
