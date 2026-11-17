import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

// PATCH { enabled: boolean }: turn the company's reminder texts on or off.
export async function PATCH(request: Request) {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    if (typeof body.enabled !== "boolean") {
      return NextResponse.json({ error: "enabled must be true or false" }, { status: 400 });
    }

    const { error } = await createServiceClient()
      .from("companies")
      .update({ sms_reminders_enabled: body.enabled })
      .eq("id", auth.companyId);

    // The column comes from migration 050.
    if (error && ["PGRST204", "42703"].includes(error.code)) {
      return NextResponse.json(
        { error: "Reminder texts are not available yet. The database needs migration 050." },
        { status: 409 }
      );
    }
    if (error) {
      console.error("[company-reminders] Update failed:", error);
      return NextResponse.json({ error: "Could not save the setting" }, { status: 500 });
    }

    return NextResponse.json({ enabled: body.enabled });
  } catch (err) {
    console.error("[company-reminders] Error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
