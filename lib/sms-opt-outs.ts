import type { SupabaseClient } from "@supabase/supabase-js";

// People who replied STOP. Every SMS the app sends is checked against this
// list first (see sendSms in lib/twilio.ts).
//
// All texts go out from one shared number, so an opt-out is by phone number
// and applies to every company: a STOP sent to that number must stop all
// texts from it.

// Postgres / PostgREST codes for "that table does not exist" (migration 050
// has not been run yet).
const MISSING_TABLE = ["42P01", "PGRST205"];

// One spelling per number: digits only, without the US country code.
// "+1 (801) 555-0101" and "8015550101" are the same phone.
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
}

// The number in the form the SMS provider needs. Ten-digit numbers are US.
export function toE164(phone: string): string {
  if (phone.trim().startsWith("+")) return "+" + phone.replace(/\D/g, "");
  const digits = normalizePhone(phone);
  return digits.length === 10 ? `+1${digits}` : `+${digits}`;
}

// The opted-out numbers among `phones`. If the lookup fails for any reason
// other than the table not existing yet, this throws: sending to someone who
// opted out is worse than not sending.
export async function findOptedOut(
  supabase: SupabaseClient,
  phones: string[]
): Promise<Set<string>> {
  const normalized = [...new Set(phones.map(normalizePhone).filter(Boolean))];
  if (normalized.length === 0) return new Set();

  const { data, error } = await supabase
    .from("sms_opt_outs")
    .select("phone")
    .in("phone", normalized);

  if (error) {
    if (MISSING_TABLE.includes(error.code)) return new Set();
    throw new Error(`Opt-out lookup failed: ${error.message}`);
  }
  return new Set(data.map((row) => row.phone));
}

export async function isOptedOut(supabase: SupabaseClient, phone: string): Promise<boolean> {
  return (await findOptedOut(supabase, [phone])).has(normalizePhone(phone));
}

// STOP: remember the number. Returns false if it could not be saved.
export async function recordOptOut(
  supabase: SupabaseClient,
  phone: string,
  companyId: string | null
): Promise<boolean> {
  const { error } = await supabase
    .from("sms_opt_outs")
    .upsert({ phone: normalizePhone(phone), company_id: companyId }, { onConflict: "phone" });
  if (error) console.error("[sms-opt-outs] Saving an opt-out failed:", error);
  return !error;
}

// START: forget the number. Returns false if it could not be removed.
export async function clearOptOut(supabase: SupabaseClient, phone: string): Promise<boolean> {
  const { error } = await supabase
    .from("sms_opt_outs")
    .delete()
    .eq("phone", normalizePhone(phone));
  if (error) console.error("[sms-opt-outs] Removing an opt-out failed:", error);
  return !error;
}
