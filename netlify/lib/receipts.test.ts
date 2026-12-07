import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInput, isReceipt, normalise, parseReview, toMarkdown, verifyReceipts, LIMITS } from "./receipts.ts";

const notes = `Q1: Moved the billing service off the old cron box. Outages dropped from 6 a month to 1.
Mentored two new hires, Priya and Tom, through their first on-call week.
Wrote the “how we deploy” guide — the team now uses it for every release.`;

test("checkInput rejects too short and too long", () => {
  assert.equal(checkInput("short"), "too_short");
  assert.equal(checkInput("x".repeat(LIMITS.maxChars + 1)), "too_long");
  assert.equal(checkInput("y".repeat(LIMITS.minChars)), null);
});

test("normalise ignores case, punctuation, curly quotes and line breaks", () => {
  assert.equal(normalise("The “How We\nDeploy” guide!"), "the how we deploy guide");
});

test("isReceipt finds a real quote despite punctuation differences", () => {
  const hay = normalise(notes);
  assert.equal(isReceipt('wrote the "how we deploy" guide', hay), true);
  assert.equal(isReceipt("Outages dropped from 6 a month to 1", hay), true);
});

test("isReceipt rejects invented or changed quotes", () => {
  const hay = normalise(notes);
  assert.equal(isReceipt("Outages dropped from 6 a month to 0", hay), false);
  assert.equal(isReceipt("Led the company offsite", hay), false);
});

test("isReceipt rejects quotes too short to prove anything", () => {
  assert.equal(isReceipt("billing", normalise(notes)), false);
});

test("parseReview reads JSON wrapped in a code fence and trims to limits", () => {
  const raw = "Here you go:\n```json\n" +
    JSON.stringify({ headline: "A steady year", themes: [{ title: "Reliability", wins: [{ claim: "I moved billing", impact: "", receipts: ["a", "b", "c", "d"] }] }], growth: ["x"], nextYear: [] }) +
    "\n```";
  const r = parseReview(raw);
  assert.ok(r);
  assert.equal(r.headline, "A steady year");
  assert.equal(r.themes[0].wins[0].receipts.length, 3);
});

test("parseReview returns null for non-JSON", () => {
  assert.equal(parseReview("sorry, I cannot"), null);
  assert.equal(parseReview("{not json}"), null);
});

test("parseReview survives wrong types", () => {
  const r = parseReview(JSON.stringify({ headline: 4, themes: [{ title: null, wins: "no" }], growth: "x" }));
  assert.ok(r);
  assert.equal(r.headline, "");
  assert.deepEqual(r.themes[0].wins, []);
  assert.deepEqual(r.growth, []);
});

test("verifyReceipts keeps real wins and drops invented ones", () => {
  const checked = verifyReceipts(
    {
      headline: "Calmer systems, stronger team",
      themes: [
        { title: "Reliability", wins: [{ claim: "I moved billing off the cron box.", impact: "Fewer outages.", receipts: ["Moved the billing service off the old cron box", "Cut costs by 40%"] }] },
        { title: "Leadership", wins: [{ claim: "I led the offsite.", impact: "", receipts: ["Led the company offsite"] }] },
      ],
      growth: [],
      nextYear: [],
    },
    notes,
  );
  assert.equal(checked.kept, 1);
  assert.equal(checked.dropped, 1);
  assert.equal(checked.themes.length, 1);
  assert.deepEqual(checked.themes[0].wins[0].receipts, ["Moved the billing service off the old cron box"]);
});

test("toMarkdown has no em dashes and lists receipts", () => {
  const md = toMarkdown({ headline: "My year", themes: [{ title: "Team", wins: [{ claim: "I mentored two new hires.", impact: "", receipts: ["Mentored two new hires"] }] }], growth: ["Patience"], nextYear: [], kept: 1, dropped: 0 });
  assert.ok(md.includes('Receipt: "Mentored two new hires"'));
  assert.ok(!md.includes("—"));
});

test("the live demo on /how keeps the real quote and drops the invented one", () => {
  const notes = normalise("March: new booking flow shipped. Drop-off on the dates screen went from 33% to 12% in the first month.");
  assert.equal(isReceipt("Drop-off on the dates screen went from 33% to 12%", notes), true);
  assert.equal(isReceipt("Bookings doubled after the launch", notes), false);
});
