// Stage-1 lead screening: fast rules that catch vendor pitches, fake contact
// details and duplicates before a lead gets a price or any message.
//
// Pure functions with no imports, so the rules can be tested on their own
// (tests/lead-screening.test.mjs) and run by scripts/screen-leads-dry-run.mjs.
// Database work lives in lib/lead-screening-store.ts.

export type ScreenCategory = "ok" | "fake_phone" | "duplicate" | "vendor_pitch" | "no_pest_issue";

export type ScreenInput = {
  name: string | null;
  phone: string | null;
  pestType: string | null;
  message: string;
};

export type RecentLead = {
  id: string;
  name: string | null;
  phone: string | null;
  message: string;
  createdAt: Date;
};

export type ScreenResult = {
  category: ScreenCategory;
  score: number;
  flagged: boolean;
  reasons: string[];
  // Earlier leads sending near-identical text; they get flagged too.
  duplicateIds: string[];
};

// Two signals are needed to flag, so one odd detail never blocks a homeowner.
// Near-duplicate text from a different name is the exception: that's the
// pitch-blast pattern, and it flags both leads on its own.
export const FLAG_AT = 50;
const DUPLICATE_WINDOW_DAYS = 30;
const NEAR_DUPLICATE_SIMILARITY = 0.6;

const POINTS = {
  fake_phone: 40,
  near_duplicate_text: FLAG_AT,
  vendor_pitch: 35,
  // Couples share a phone, and "Mike" and "Michael" are the same person.
  same_phone_other_name: 30,
  no_pest_issue: 25,
} as const;

const TOLL_FREE_AREA_CODES = new Set(["800", "833", "844", "855", "866", "877", "888"]);

// Words that show the person has a pest or property problem.
const PEST_OR_PROBLEM =
  /\b(ants?|roach(es)?|cockroach(es)?|termites?|mice|mouse|rats?|rodents?|spiders?|bees?|wasps?|hornets?|yellow ?jackets?|bed ?bugs?|fleas?|ticks?|mosquito(es)?|scorpions?|crickets?|silverfish|beetles?|moths?|earwigs?|gophers?|moles?|voles?|squirrels?|raccoons?|birds?|pigeons?|bats?|snakes?|skunks?|possums?|opossums?|wildlife|bugs?|insects?|pests?|infest(ed|ation)?|nests?|hives?|droppings|bites?|bitten|stung|stings?|chew(ed|ing)?|scratching|crawling|attic|crawl ?space|basement|garage|kitchen|yard|lawn|weeds?|spray(ing)?|treatment|inspection|exterminat\w*)\b/i;

// An organisation signing off: "Thank you, DataPallas Team", "Acme LLC".
const ORG_WORD = /\b(team|inc|llc|ltd|corp|company|agency|marketing|media|solutions|partners|promotions?|studio|labs|group|consulting)\b/i;
const SIGN_OFF = /\b(thank you|thanks|regards|sincerely|best|cheers)\b[\s,.!-]*([^\n]{0,80})$/i;
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/;
const URL_OR_DOMAIN = /\bhttps?:\/\/\S+|\b[\w-]+\.(com|net|org|io|co|ai|app|dev|site)\b/i;

// Offers aimed at the business. Bare "free" is left out on purpose:
// homeowners ask for a "free estimate" or "free inspection" all the time.
const OFFERS: [RegExp, string][] = [
  [/\bfree and open[- ]source\b/i, "free and open-source"],
  [/\bfree (trial|demo|website|site|audit|account|plan)\b/i, "free trial or product"],
  [/\bfor free\b/i, "for free"],
  [/\blicens(e|es|ed|ing)\b[^.]{0,60}\bdata\b|\bdata\b[^.]{0,60}\blicens(e|es|ed|ing)\b/i, "license your data"],
  [/\bROI\b/i, "ROI"],
  [/\b(i|we)('ve| have)? (built|made|designed|created)\b[^.]{0,60}\b(site|website|web ?page|app)\b/i, "we built you a site"],
  [/\b(live )?demo\b|\w+demo\.\w+/i, "demo"],
  [/\b(generate|bring in|get you) (more )?(leads|calls|customers|revenue|roi)\b/i, "more leads or calls"],
  [/\bcompanies retained\b|\bretained with (me|us)\b/i, "clients retained"],
  [/\b(seo|lead generation|marketing services|web design services)\b/i, "marketing services"],
];

function digitsOnly(phone: string | null): string {
  return (phone ?? "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
}

function normalizedName(name: string | null): string {
  return (name ?? "").toLowerCase().replace(/[^a-z]/g, "");
}

function words(text: string): Set<string> {
  return new Set(text.toLowerCase().match(/[a-z0-9$']{3,}/g) ?? []);
}

// Share of distinct words the two messages have in common (Jaccard).
export function textSimilarity(a: string, b: string): number {
  const wa = words(a);
  const wb = words(b);
  if (wa.size === 0 || wb.size === 0) return 0;
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared++;
  return shared / (wa.size + wb.size - shared);
}

function phoneSignal(phone: string | null): string | null {
  const d = digitsOnly(phone);
  if (d.length !== 10) return null;
  if (TOLL_FREE_AREA_CODES.has(d.slice(0, 3))) return `toll-free number (${d.slice(0, 3)})`;
  if (d.slice(3, 6) === "555") return "555 number";
  return null;
}

function namesPestOrProblem(input: ScreenInput): boolean {
  const pest = (input.pestType ?? "").trim().toLowerCase();
  if (pest && pest !== "other") return true;
  // Pitches name the business ("Abbott Pest Control", "the pest control
  // space") and link to it (abbott-pest-control.example.com), which says
  // nothing about a problem at the sender's home.
  const text = input.message
    .replace(new RegExp(EMAIL.source, "g"), " ")
    .replace(new RegExp(URL_OR_DOMAIN.source, "gi"), " ")
    .replace(/\S+\.(com|net|org|io|co|ai|app|dev|site)\S*/gi, " ")
    .replace(/pest[\s-]?control/gi, " ");
  return PEST_OR_PROBLEM.test(text);
}

function orgSignatureWithContact(input: ScreenInput): string | null {
  const signOff = input.message.trim().match(SIGN_OFF)?.[2] ?? "";
  const signedByOrg = ORG_WORD.test(signOff) || ORG_WORD.test(input.name ?? "");
  if (!signedByOrg) return null;
  if (EMAIL.test(input.message)) return "signed by a company, gives its own email";
  if (URL_OR_DOMAIN.test(input.message)) return "signed by a company, gives its own website";
  return null;
}

type Duplicates = {
  samePhone: string[];
  nearDuplicate: { ids: string[]; reasons: string[] };
};

function findDuplicates(input: ScreenInput, recent: RecentLead[], now: Date): Duplicates {
  const since = now.getTime() - DUPLICATE_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const phone = digitsOnly(input.phone);
  const name = normalizedName(input.name);
  const found: Duplicates = { samePhone: [], nearDuplicate: { ids: [], reasons: [] } };

  for (const lead of recent) {
    if (lead.createdAt.getTime() < since) continue;
    // The same person sending the form twice under the same name is fine.
    if (normalizedName(lead.name) === name) continue;
    const label = lead.name ?? "unnamed";

    if (phone.length === 10 && digitsOnly(lead.phone) === phone) {
      found.samePhone.push(`same phone as "${label}" with a different name`);
    }
    if (input.message.length >= 40 && textSimilarity(input.message, lead.message) >= NEAR_DUPLICATE_SIMILARITY) {
      found.nearDuplicate.ids.push(lead.id);
      found.nearDuplicate.reasons.push(`near-duplicate of "${label}"`);
    }
  }
  return found;
}

type Signal = { category: Exclude<ScreenCategory, "ok">; points: number; reason: string };

export function screenLead(input: ScreenInput, recent: RecentLead[] = [], now = new Date()): ScreenResult {
  const fired: Signal[] = [];

  const phone = phoneSignal(input.phone);
  if (phone) fired.push({ category: "fake_phone", points: POINTS.fake_phone, reason: phone });

  const duplicates = findDuplicates(input, recent, now);
  if (duplicates.nearDuplicate.ids.length) {
    fired.push({ category: "duplicate", points: POINTS.near_duplicate_text, reason: duplicates.nearDuplicate.reasons.join("; ") });
  }
  if (duplicates.samePhone.length) {
    fired.push({ category: "duplicate", points: POINTS.same_phone_other_name, reason: duplicates.samePhone.join("; ") });
  }

  const pitch: string[] = [];
  const signature = orgSignatureWithContact(input);
  if (signature) pitch.push(signature);
  const offers = OFFERS.filter(([pattern]) => pattern.test(input.message)).map(([, label]) => label);
  if (offers.length) pitch.push(`offer: ${offers.join(", ")}`);
  // A company signature and an offer are two separate signals.
  for (const reason of pitch) fired.push({ category: "vendor_pitch", points: POINTS.vendor_pitch, reason });

  if (!namesPestOrProblem(input)) {
    fired.push({ category: "no_pest_issue", points: POINTS.no_pest_issue, reason: "pest type Other and no pest or problem named" });
  }

  const score = fired.reduce((sum, f) => sum + f.points, 0);
  const flagged = score >= FLAG_AT;
  const strongest = [...fired].sort((a, b) => b.points - a.points)[0];

  return {
    category: flagged && strongest ? strongest.category : "ok",
    score,
    flagged,
    reasons: fired.map((f) => f.reason),
    // Only the pitch-blast pattern flags the earlier lead; a shared phone
    // alone may be the other half of a couple.
    duplicateIds: duplicates.nearDuplicate.ids,
  };
}

// Quote-form leads store the visitor's text inside the summary:
// "Quote form: Other. Home: 2,000 sq ft. Details: <text>".
export function leadMessageText(lead: { summary?: string | null; description?: string | null }): string {
  const summary = lead.summary ?? "";
  const details = summary.match(/Details:\s*([\s\S]*)$/)?.[1];
  return [details ?? summary, lead.description ?? ""].filter(Boolean).join("\n").trim();
}

// Stored reasons in plain words for the leads list, e.g.
// "toll-free number, sales pitch". Several pitch reasons read as one.
const PLAIN_LABELS: [RegExp, string][] = [
  [/^555 number/, "fake 555 number"],
  [/^toll-free number/, "toll-free number"],
  [/^near-duplicate of|^duplicate of a later lead/, "same message as another lead"],
  [/^same phone as/, "same phone as another lead"],
  [/^signed by a company|^offer:/, "sales pitch"],
  [/^pest type Other/, "no pest problem mentioned"],
];

export function plainScreenReasons(reasons: string[]): string {
  const labels: string[] = [];
  for (const reason of reasons) {
    for (const part of reason.split("; ")) {
      const label = PLAIN_LABELS.find(([pattern]) => pattern.test(part))?.[1] ?? part;
      if (!labels.includes(label)) labels.push(label);
    }
  }
  return labels.join(", ");
}
