import { test } from "node:test";
import assert from "node:assert/strict";
import { handleReview, handleShare, type Deps } from "./handlers.ts";
import { memoryKV } from "./store.ts";
import { PER_VISITOR_PER_DAY, dailyCap, refundQuota, takeQuota, totalCap } from "./quota.ts";
import { dailySweep } from "./sweep.ts";
import { HOLD_MS, SHARE_MS } from "./shares.ts";

const notes = "In April I rebuilt the support inbox rules. First replies now go out within two hours instead of a day. ".repeat(3);
const modelJson = JSON.stringify({ headline: "Faster support", themes: [{ title: "Support", wins: [{ claim: "I rebuilt the inbox rules.", impact: "Customers hear back sooner.", receipts: ["First replies now go out within two hours instead of a day"] }] }], growth: ["Writing clear rules"], nextYear: [] });
const okFetch = (async () => new Response(JSON.stringify({ content: [{ type: "text", text: modelJson }] }))) as unknown as typeof fetch;
const env = { ANTHROPIC_API_KEY: "k", ANTHROPIC_BASE_URL: "https://gw.test" };

let clock = Date.UTC(2026, 11, 10, 12);
const deps = (over: Partial<Deps> = {}): Deps => ({ kv: memoryKV(), env, ip: "203.0.113.9", now: () => clock, fetchFn: okFetch, ...over });
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://receipts.test${path}`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

test("review: happy path returns a checked review and a held id", async () => {
  const res = await handleReview(post("/api/review", { notes, role: "Support lead" }), deps());
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.review.kept, 1);
  assert.match(data.heldId, /^[A-Za-z0-9_-]{22}$/);
  assert.equal(data.left, PER_VISITOR_PER_DAY - 1);
});

test("review: rejects wrong method, other sites, bad JSON, short and huge input", async () => {
  const d = deps();
  assert.equal((await handleReview(new Request("https://receipts.test/api/review"), d)).status, 405);
  assert.equal((await handleReview(post("/api/review", { notes }, { origin: "https://evil.test" }), d)).status, 403);
  assert.equal((await handleReview(new Request("https://receipts.test/api/review", { method: "POST", body: "{nope" }), d)).status, 400);
  assert.equal((await handleReview(post("/api/review", { notes: "too short" }), d)).status, 400);
  assert.equal((await handleReview(post("/api/review", { notes: "x".repeat(70_000) }), d)).status, 413);
});

test("review: per-visitor limit, and a failed model call is refunded", async () => {
  const kv = memoryKV();
  const bad = (async () => new Response("down", { status: 503 })) as unknown as typeof fetch;
  assert.equal((await handleReview(post("/api/review", { notes }), deps({ kv, fetchFn: bad }))).status, 502);
  for (let i = 0; i < PER_VISITOR_PER_DAY; i++) assert.equal((await handleReview(post("/api/review", { notes }), deps({ kv }))).status, 200);
  const res = await handleReview(post("/api/review", { notes }), deps({ kv }));
  assert.equal(res.status, 429);
  assert.equal((await res.json()).error, "visitor_limit");
  assert.equal((await handleReview(post("/api/review", { notes }), deps({ kv, ip: "198.51.100.1" }))).status, 200);
});

test("quota: global daily cap applies to everyone and resets next day", async () => {
  const kv = memoryKV();
  const day = new Date(Date.UTC(2026, 11, 10));
  assert.equal((await takeQuota(kv, "a", day, 2)).ok, true);
  assert.equal((await takeQuota(kv, "b", day, 2)).ok, true);
  assert.deepEqual(await takeQuota(kv, "c", day, 2), { ok: false, reason: "daily_limit" });
  assert.equal((await takeQuota(kv, "c", new Date(Date.UTC(2026, 11, 11)), 2)).ok, true);
});

test("quota: cap env falls back safely", () => {
  assert.equal(dailyCap(undefined), 20);
  assert.equal(dailyCap("abc"), 20);
  assert.equal(dailyCap("-5"), 20);
  assert.equal(dailyCap("0"), 0);
  assert.equal(dailyCap("40"), 40);
});

test("quota: raw IP is never stored", async () => {
  const kv = memoryKV();
  const keys: string[] = [];
  const spy = { ...kv, set: async (k: string, v: unknown) => { keys.push(k); return kv.set(k, v); } };
  await takeQuota(spy, "203.0.113.9", new Date(), 5);
  assert.ok(keys.every((k) => !k.includes("203.0.113.9")));
});

async function reviewThenShare(d: Deps, withReceipts: boolean) {
  const { heldId } = await (await handleReview(post("/api/review", { notes }), d)).json();
  return handleShare(post("/api/share", { heldId, withReceipts }), d);
}

test("share: hides receipts unless asked, readable by id, deletable only with the key", async () => {
  const d = deps();
  const res = await reviewThenShare(d, false);
  assert.equal(res.status, 201);
  const { id, deleteKey } = await res.json();
  const got = await (await handleShare(new Request(`https://receipts.test/api/share/${id}`), d)).json();
  assert.deepEqual(got.review.themes[0].wins[0].receipts, []);
  assert.equal(got.withReceipts, false);
  const del = (key: string) => handleShare(new Request(`https://receipts.test/api/share/${id}`, { method: "DELETE", body: JSON.stringify({ deleteKey: key }) }), d);
  assert.equal((await del("wrong-key-wrong-key")).status, 404);
  assert.equal((await del(deleteKey)).status, 200);
  assert.equal((await handleShare(new Request(`https://receipts.test/api/share/${id}`), d)).status, 404);
});

test("share: keeps receipts when the author opts in", async () => {
  const d = deps();
  const { id } = await (await reviewThenShare(d, true)).json();
  const got = await (await handleShare(new Request(`https://receipts.test/api/share/${id}`), d)).json();
  assert.equal(got.review.themes[0].wins[0].receipts.length, 1);
});

test("share: a held review works once, expires after 30 minutes, and unknown ids fail", async () => {
  const d = deps();
  const { heldId } = await (await handleReview(post("/api/review", { notes }), d)).json();
  assert.equal((await handleShare(post("/api/share", { heldId: "made-up-id-made-up-id" }), d)).status, 410);
  assert.equal((await handleShare(post("/api/share", { heldId }), d)).status, 201);
  assert.equal((await handleShare(post("/api/share", { heldId }), d)).status, 410);
  const second = await (await handleReview(post("/api/review", { notes }), d)).json();
  const later = deps({ kv: d.kv, now: () => clock + HOLD_MS + 1 });
  assert.equal((await handleShare(post("/api/share", { heldId: second.heldId }), later)).status, 410);
});

test("share: expires after 30 days", async () => {
  const d = deps();
  const { id } = await (await reviewThenShare(d, false)).json();
  const later = deps({ kv: d.kv, now: () => clock + SHARE_MS + 1 });
  assert.equal((await handleShare(new Request(`https://receipts.test/api/share/${id}`), later)).status, 404);
});

test("share: refuses other sites", async () => {
  assert.equal((await handleShare(post("/api/share", { heldId: "x" }, { origin: "https://evil.test" }), deps())).status, 403);
});

test("a lifetime budget caps the site's credit use, survives the daily sweep, and refunds failures", async () => {
  const kv = memoryKV();
  const d1 = new Date("2026-12-10T10:00:00Z"), d2 = new Date("2026-12-11T10:00:00Z");
  assert.equal(totalCap(undefined), 150);
  assert.equal((await takeQuota(kv, "a", d1, 20, 2)).ok, true);
  assert.equal((await takeQuota(kv, "b", d1, 20, 2)).ok, true);
  assert.deepEqual(await takeQuota(kv, "c", d1, 20, 2), { ok: false, reason: "budget_spent" });
  await dailySweep(kv, d2.getTime());
  assert.deepEqual(await takeQuota(kv, "d", d2, 20, 2), { ok: false, reason: "budget_spent" });
  await refundQuota(kv, "b", d1);
  assert.equal((await takeQuota(kv, "e", d2, 20, 2)).ok, true);
});
