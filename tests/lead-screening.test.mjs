// Stage-1 screening rules, tested against real leads Abbott Pest Control
// received (text copied as given; the live rows are not touched).
// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { screenLead, leadMessageText, plainScreenReasons, FLAG_AT } from "../lib/lead-screening.ts";

const NOW = new Date("2026-12-01T12:00:00Z");
const daysAgo = (n) => new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000);

const DATAPALLAS = {
  name: "DataPallas Team",
  phone: "+17025551234",
  pestType: "Other",
  message:
    "We build DataPallas (datapallas.com), a free and open-source BI and data platform... You can reach us at contact-...@c.datapallas.com. Thank you, DataPallas Team.",
};
const REDDIT = {
  name: "Reddit Promotion",
  phone: "+18005811766",
  pestType: "Other",
  message:
    "using Reddit I generate ROI for people in the pest control service space... over 300 companies retained with me...",
};
const MICHAEL = {
  name: "Michael Turner",
  phone: "+12674892720",
  pestType: "Other",
  message:
    "AI research teams are licensing de-identified business data from companies like Abbott Pest Control... estimates $150K to over $1M... email me at michael@whitmoredatapartners.com",
};
const JAMES = {
  name: "James Ashford",
  phone: "+12674892720",
  pestType: "Other",
  message:
    "We're looking to license de-identified business data from Abbott Pest Control... james.ashford@atriumlicensing.com",
};
const TIAGO = {
  name: "Tiago Rama",
  phone: null,
  pestType: "Other",
  message:
    "I built Abbott Pest Control a site that's set up to bring in more calls... https://abbott-pest-control.getlivedemo.com",
};

test("DataPallas: 555 number, company signature with its own email, free product", () => {
  const r = screenLead(DATAPALLAS, [], NOW);
  assert.equal(r.flagged, true);
  assert.ok(r.reasons.includes("555 number"));
  assert.ok(r.reasons.some((x) => x.startsWith("signed by a company")));
  assert.ok(r.reasons.some((x) => x.includes("free and open-source")));
  assert.ok(r.reasons.some((x) => x.includes("no pest or problem")));
});

test("Reddit Promotion: toll-free number and an ROI pitch", () => {
  const r = screenLead(REDDIT, [], NOW);
  assert.equal(r.flagged, true);
  assert.ok(r.reasons.includes("toll-free number (800)"));
  assert.ok(r.reasons.some((x) => x.includes("ROI")));
});

test("Michael Turner: data-licensing offer on its own is enough", () => {
  const r = screenLead(MICHAEL, [], NOW);
  assert.equal(r.flagged, true);
  assert.equal(r.category, "vendor_pitch");
  assert.ok(r.reasons.some((x) => x.includes("license your data")));
});

test("James Ashford: still flagged; the shared phone with Michael Turner is one signal", () => {
  const earlier = { id: "lead-michael", ...MICHAEL, createdAt: daysAgo(4) };
  const r = screenLead(JAMES, [earlier], NOW);
  assert.equal(r.flagged, true);
  assert.ok(r.reasons.some((x) => x.includes('same phone as "Michael Turner"')));
  assert.ok(r.reasons.some((x) => x.includes("license your data")));
  // A shared phone alone doesn't flag the earlier lead (Michael is flagged on his own).
  assert.deepEqual(r.duplicateIds, []);
});

test("a lead older than 30 days doesn't count as a duplicate", () => {
  const old = { id: "lead-michael", ...MICHAEL, createdAt: daysAgo(31) };
  assert.ok(!screenLead(JAMES, [old], NOW).reasons.some((x) => x.includes("same phone")));
});

test("Tiago Rama: 'I built you a site' plus a demo link", () => {
  const r = screenLead(TIAGO, [], NOW);
  assert.equal(r.flagged, true);
  assert.ok(r.reasons.some((x) => x.includes("we built you a site")));
  assert.ok(r.reasons.some((x) => x.includes("demo")));
});

test("near-duplicate text from a different phone is flagged", () => {
  const first = { id: "lead-1", name: "A", phone: "+17025550000", message: MICHAEL.message, createdAt: daysAgo(2) };
  const r = screenLead({ ...MICHAEL, name: "B", phone: "+13105559999".replace("555", "321") }, [first], NOW);
  assert.deepEqual(r.duplicateIds, ["lead-1"]);
});

// Real homeowners must pass.
const HOMEOWNERS = [
  { name: "Maria Lopez", phone: "+17025012233", pestType: "Ants", message: "Ants all over the kitchen counter. Can I get a free estimate?" },
  { name: "Dan Park", phone: "+17025012234", pestType: "Other", message: "Something is scratching in the attic at night, maybe squirrels." },
  { name: "Lee", phone: "+17025012235", pestType: "Other", message: "Do you service Henderson? Need pest control ASAP." },
  { name: "Kim", phone: "+17025012236", pestType: "Rodents", message: "" },
  { name: "Sam", phone: "+17025012237", pestType: "Other", message: "We demolished an old shed and found droppings everywhere." },
];
for (const h of HOMEOWNERS) {
  test(`homeowner passes: ${h.name}`, () => {
    const r = screenLead(h, [], NOW);
    assert.equal(r.flagged, false, `score ${r.score}: ${r.reasons.join("; ")}`);
    assert.equal(r.category, "ok");
    assert.ok(r.score < FLAG_AT);
  });
}

test("same household texting twice under one name is not a duplicate", () => {
  const earlier = { id: "lead-1", name: "Maria Lopez", phone: "+17025012233", message: "Ants in the kitchen", createdAt: daysAgo(3) };
  assert.equal(screenLead(HOMEOWNERS[0], [earlier], NOW).duplicateIds.length, 0);
});

test("the same person resending near-identical text under the same name is not a duplicate", () => {
  const msg = "Rats in the garage again, they chewed through the dryer vent. Please call me back today.";
  const earlier = { id: "lead-1", name: "Jennifer Obrien", phone: "+17025012240", message: msg, createdAt: daysAgo(1) };
  const r = screenLead({ name: "Jennifer Obrien", phone: "+17025012240", pestType: "Rodents", message: msg + " Thanks" }, [earlier], NOW);
  assert.equal(r.flagged, false);
});

test("a couple sharing a phone with normal pest messages passes", () => {
  const wife = { id: "lead-1", name: "Pat Smith", phone: "+17025012241", message: "Spiders in the garage and by the back door", createdAt: daysAgo(5) };
  const r = screenLead({ name: "Chris Smith", phone: "+17025012241", pestType: "Spiders", message: "Following up on spiders, they're in the garage again" }, [wife], NOW);
  assert.equal(r.flagged, false, `score ${r.score}: ${r.reasons.join("; ")}`);
  assert.deepEqual(r.duplicateIds, []);
});

test('"Mike" and "Michael" on one phone with a pest message passes', () => {
  const earlier = { id: "lead-1", name: "Michael Reyes", phone: "+17025012242", message: "Ants in the kitchen", createdAt: daysAgo(2) };
  const r = screenLead({ name: "Mike Reyes", phone: "+17025012242", pestType: "Ants", message: "Still seeing ants near the sink" }, [earlier], NOW);
  assert.equal(r.flagged, false);
});

test("near-duplicate text from a different name flags on its own, and flags both", () => {
  const text = "Hello, we noticed your business and would love to talk about working together on something this week, please reply.";
  const first = { id: "lead-1", name: "Alex Grey", phone: "+17025012250", message: text, createdAt: daysAgo(3) };
  const r = screenLead({ name: "Jordan Blue", phone: "+17025012251", pestType: "Ants", message: text + " Ants." }, [first], NOW);
  assert.equal(r.flagged, true);
  assert.equal(r.category, "duplicate");
  assert.deepEqual(r.duplicateIds, ["lead-1"]);
});

test("leadMessageText pulls the visitor's text out of a quote-form summary", () => {
  assert.equal(leadMessageText({ summary: "Quote form: Other. Home: 2,000 sq ft. Details: hello there" }), "hello there");
  assert.equal(leadMessageText({ summary: "Chatted about ants", description: null }), "Chatted about ants");
});

test("reasons read in plain words, with every reason the rules produce covered", () => {
  const michael = { id: "lead-michael", ...MICHAEL, createdAt: daysAgo(4) };
  const all = [
    ...screenLead(DATAPALLAS, [], NOW).reasons,
    ...screenLead(REDDIT, [], NOW).reasons,
    ...screenLead(JAMES, [michael], NOW).reasons,
    ...screenLead({ ...MICHAEL, name: "B", phone: "+13103219999" }, [{ id: "x", name: "A", phone: "+17025010000", message: MICHAEL.message, createdAt: daysAgo(1) }], NOW).reasons,
    'duplicate of a later lead from "James Ashford"',
  ];
  const plain = plainScreenReasons(all);
  assert.ok(!/offer:|signed by|pest type|"/.test(plain), plain);
  assert.equal(
    plain,
    "fake 555 number, sales pitch, no pest problem mentioned, toll-free number, same phone as another lead, same message as another lead"
  );
  assert.equal(plainScreenReasons(screenLead(REDDIT, [], NOW).reasons), "toll-free number, sales pitch, no pest problem mentioned");
});
