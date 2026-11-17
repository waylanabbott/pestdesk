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

    for (let i = 0; i < 20 && formatDateStr(nextDate) <= cutoffStr; i++) {
      const dateStr = formatDateStr(nextDate);
      if (dateStr >= todayStr) {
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
        } else if (visitId) {
          created.push({ id: visitId, plan, scheduled_date: dateStr });
        }
      }
      nextDate = calculateNextServiceDate(plan, nextDate);
    }
  }

  return { created, errors };
}
