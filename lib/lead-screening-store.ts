import { createServiceClient } from "@/lib/supabase/server";
import { leadMessageText, screenLead, type ScreenInput, type ScreenResult } from "@/lib/lead-screening";

type Db = ReturnType<typeof createServiceClient>;

const DUPLICATE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

// Screens a lead against the company's leads from the last 30 days. If that
// lookup fails, the lead is still screened on everything except duplicates.
export async function screenAgainstRecent(
  db: Db,
  companyId: string,
  input: ScreenInput,
  excludeLeadId?: string
): Promise<ScreenResult> {
  let query = db
    .from("leads")
    .select("id, homeowner_name, homeowner_phone, summary, description, created_at")
    .eq("company_id", companyId)
    .gte("created_at", new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString());
  if (excludeLeadId) query = query.neq("id", excludeLeadId);

  const { data, error } = await query;
  if (error) console.error("[screening] Loading recent leads failed; skipping the duplicate check:", error);

  const recent = (data ?? []).map((lead) => ({
    id: lead.id,
    name: lead.homeowner_name,
    phone: lead.homeowner_phone,
    message: leadMessageText(lead),
    createdAt: new Date(lead.created_at),
  }));
  return screenLead(input, recent);
}

export function screeningColumns(result: ScreenResult) {
  return {
    screen_category: result.category,
    screen_score: result.score,
    screen_reasons: result.reasons,
    screened_at: new Date().toISOString(),
  };
}

// "Flag both": the earlier lead in a duplicate pair is marked too. Only leads
// nobody has worked yet (new or tracking) are moved to unqualified.
export async function flagEarlierDuplicates(db: Db, companyId: string, result: ScreenResult, laterLeadName: string | null) {
  if (!result.duplicateIds.length) return;

  const { error } = await db
    .from("leads")
    .update({
      screen_category: "duplicate",
      screen_reasons: [`duplicate of a later lead from "${laterLeadName ?? "unnamed"}"`],
      screened_at: new Date().toISOString(),
    })
    .eq("company_id", companyId)
    .in("id", result.duplicateIds);
  if (error) {
    console.error("[screening] Flagging earlier duplicates failed:", { ids: result.duplicateIds, error });
    return;
  }

  const { error: statusError } = await db
    .from("leads")
    .update({ status: "unqualified" })
    .eq("company_id", companyId)
    .in("id", result.duplicateIds)
    .in("status", ["new", "tracking"]);
  if (statusError) console.error("[screening] Unqualifying earlier duplicates failed:", { ids: result.duplicateIds, error: statusError });
}

// Chat leads build up over several messages, so they are screened from the
// lead's current details and everything the visitor has typed so far. Saves
// the result; a flagged lead becomes unqualified.
export async function screenChatLead(db: Db, companyId: string, leadId: string): Promise<ScreenResult | null> {
  const [{ data: lead, error: leadError }, { data: messages, error: messagesError }] = await Promise.all([
    db
      .from("leads")
      .select("homeowner_name, homeowner_phone, pest_type, status")
      .eq("id", leadId)
      .eq("company_id", companyId)
      .single(),
    db
      .from("messages")
      .select("content")
      .eq("lead_id", leadId)
      .eq("role", "user")
      .order("created_at", { ascending: true }),
  ]);
  if (leadError || !lead) {
    console.error("[screening] Loading the chat lead failed:", { leadId, error: leadError });
    return null;
  }
  if (messagesError) console.error("[screening] Loading chat messages failed:", { leadId, error: messagesError });

  const result = await screenAgainstRecent(
    db,
    companyId,
    {
      name: lead.homeowner_name,
      phone: lead.homeowner_phone,
      pestType: lead.pest_type,
      message: (messages ?? []).map((m) => m.content).join("\n"),
    },
    leadId
  );

  const update: Record<string, unknown> = screeningColumns(result);
  if (result.flagged && ["new", "tracking"].includes(lead.status)) update.status = "unqualified";
  const { error } = await db.from("leads").update(update).eq("id", leadId).eq("company_id", companyId);
  if (error) console.error("[screening] Saving the chat screening failed:", { leadId, error });

  if (result.flagged) await flagEarlierDuplicates(db, companyId, result, lead.homeowner_name);
  return result;
}
