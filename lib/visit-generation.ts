import type { SupabaseClient } from "@supabase/supabase-js";
import { calculateNextServiceDate, formatDateStr } from "./recurrence";
import type { RecurrencePlan } from "./recurrence";

export const GENERATE_HORIZON_DAYS = 56;

// Postgres unique_violation: the plan already has a visit on that date.
const UNIQUE_VIOLATION = "23505";

export interface PlanVisitRow {
  company_id: string;
  customer_id: string;
  service_plan_id: string;
  service_id: string | null;
  assigned_tech: string | null;
  scheduled_date: string;
  scheduled_time_slot: string | null;
  amount_charged: number | null;
}

export interface GeneratablePlan extends RecurrencePlan {
  id: string;
  company_id: string;
  customer_id: string;
  service_id: string | null;
  next_service_date: string | null;
  preferred_tech: string | null;
  preferred_time_slot: string | null;
  price: number | null;
  // Absent until migration 048 has been run.
  visits_generated_through?: string | null;
}

// PostgREST / Postgres codes for "that column does not exist".
const MISSING_COLUMN = ["PGRST204", "42703"];

// Records that the plan's cycles up to `date` have been dealt with. From then
// on generation never goes back to them, so a visit that was moved to another
// day, cancelled or deleted is not created again on its original date.
//
// The column comes from migration 048. Until that has been run this is a
// no-op and generation falls back to the same-date check only.
export async function markVisitsGeneratedThrough(
  supabase: SupabaseClient,
  planId: string,
  date: string | null
): Promise<void> {
  const { error } = await supabase
    .from("service_plans")
    .update({ visits_generated_through: date })
    .eq("id", planId);
  if (!error || MISSING_COLUMN.includes(error.code)) return;
  console.error("[visit-generation] Saving the generated-through date failed:", {
    plan_id: planId,
    error,
  });
}

// The only way a plan visit should be inserted. A plan gets at most one visit
// per date, whatever that visit's status: a cancelled visit is not recreated.
// The lookup covers databases without the unique index from migration 047;
// with the index, two requests racing past the lookup still cannot both insert.
export async function insertPlanVisitOnce(
  supabase: SupabaseClient,
  row: PlanVisitRow
): Promise<{ visitId: string | null; error: { message: string } | null }> {
  const { data: existing, error: lookupError } = await supabase
    .from("service_visits")
    .select("id")
    .eq("service_plan_id", row.service_plan_id)
    .eq("scheduled_date", row.scheduled_date)
    .limit(1);
  if (lookupError) return { visitId: null, error: lookupError };
  if (existing.length > 0) return { visitId: null, error: null };

  const { data, error } = await supabase
    .from("service_visits")
    .insert(row)
    .select("id")
    .single();
  if (error?.code === UNIQUE_VIOLATION) return { visitId: null, error: null };
  if (error) return { visitId: null, error };
  return { visitId: data.id, error: null };
}

export interface GeneratedVisit {
  id: string;
  plan: GeneratablePlan;
  scheduled_date: string;
}

// Creates the missing visits for each plan from its next service date up to
// the horizon. Safe to run any number of times.
export async function generatePlanVisits(
  supabase: SupabaseClient,
  plans: GeneratablePlan[]
): Promise<{ created: GeneratedVisit[]; errors: number }> {
  const todayStr = formatDateStr(new Date());
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + GENERATE_HORIZON_DAYS);
  const cutoffStr = formatDateStr(cutoff);

  const created: GeneratedVisit[] = [];
  let errors = 0;

  for (const plan of plans) {
    if (!plan.next_service_date) continue;
    let nextDate = new Date(plan.next_service_date + "T12:00:00");
    const through = plan.visits_generated_through ?? null;
    let handledThrough = through;
    let planFailed = false;

    for (let i = 0; i < 20 && formatDateStr(nextDate) <= cutoffStr; i++) {
      const dateStr = formatDateStr(nextDate);
      // Cycles at or before the generated-through date are settled: their
      // visit may since have been moved, cancelled or deleted on purpose.
      if (dateStr >= todayStr && !(through && dateStr <= through)) {
        const { visitId, error } = await insertPlanVisitOnce(supabase, {
          company_id: plan.company_id,
          customer_id: plan.customer_id,
          service_plan_id: plan.id,
          service_id: plan.service_id,
          assigned_tech: plan.preferred_tech ?? null,
          scheduled_date: dateStr,
          scheduled_time_slot: plan.preferred_time_slot ?? null,
          amount_charged: plan.price,
        });
        if (error) {
          console.error("[visit-generation] Insert failed:", { plan_id: plan.id, date: dateStr, error });
          errors++;
          planFailed = true;
        } else {
          if (visitId) created.push({ id: visitId, plan, scheduled_date: dateStr });
          if (!planFailed) handledThrough = dateStr;
        }
      }
      nextDate = calculateNextServiceDate(plan, nextDate);
    }

    if (handledThrough && handledThrough !== through) {
      await markVisitsGeneratedThrough(supabase, plan.id, handledThrough);
    }
  }

  return { created, errors };
}
