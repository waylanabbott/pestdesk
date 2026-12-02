// Dry run: shows what stage-1 screening (lib/lead-screening.ts) would say
// about a company's existing 'new' leads. Reads only; writes nothing.
//
//   node --experimental-strip-types --env-file=.env.local \
//     scripts/screen-leads-dry-run.mjs "Abbott Pest Control"
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.

import { createClient } from "@supabase/supabase-js";
import { leadMessageText, screenLead } from "../lib/lead-screening.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_MS = 30 * DAY_MS;

const companyName = process.argv[2];
if (!companyName) {
  console.error('Usage: scripts/screen-leads-dry-run.mjs "<exact company name>"');
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (use --env-file=.env.local).");
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false } });

const { data: companies, error: companyError } = await db.from("companies").select("id, name").eq("name", companyName);
if (companyError) throw companyError;
if (companies.length !== 1) {
  console.error(`Expected one company named "${companyName}", found ${companies.length}.`);
  process.exit(1);
}
const company = companies[0];

const { data: rows, error: leadsError } = await db
  .from("leads")
  .select("id, homeowner_name, homeowner_phone, pest_type, summary, description, status, created_at")
  .eq("company_id", company.id)
  .order("created_at", { ascending: true });
if (leadsError) throw leadsError;

const leads = rows.map((r) => ({
  id: r.id,
  name: r.homeowner_name,
  phone: r.homeowner_phone,
  pestType: r.pest_type,
  message: leadMessageText(r),
  status: r.status,
  createdAt: new Date(r.created_at),
}));

const table = leads
  .filter((lead) => lead.status === "new")
  .map((lead) => {
    // Both directions, so both leads in a duplicate pair show as flagged.
    const others = leads.filter(
      (o) => o.id !== lead.id && Math.abs(o.createdAt.getTime() - lead.createdAt.getTime()) <= WINDOW_MS
    );
    const r = screenLead(lead, others, lead.createdAt);
    return {
      name: lead.name ?? "(no name)",
      category: r.flagged ? r.category : "ok",
      score: r.score,
      result: r.flagged ? "would unqualify" : "pass",
      reason: r.reasons.join("; ") || "-",
    };
  });

console.log(`DRY RUN for ${company.name}: ${table.length} 'new' leads screened. Nothing was written.\n`);
console.table(table);
const flagged = table.filter((t) => t.result !== "pass").length;
console.log(`\n${flagged} would be unqualified, ${table.length - flagged} pass.`);
