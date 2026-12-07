import { test } from "node:test";
import assert from "node:assert/strict";
import { writeReview } from "./gateway.ts";

const notes = "Shipped the new onboarding flow in March. Sign-ups that finished setup went from 41% to 63%. ".repeat(3);
const env = { ANTHROPIC_API_KEY: "test-key", ANTHROPIC_BASE_URL: "https://gateway.test/" };
const reply = (text: string, status = 200) =>
  (async () => new Response(JSON.stringify({ content: [{ type: "text", text }] }), { status })) as unknown as typeof fetch;

test("no gateway env means a clear error, not a crash", async () => {
  assert.deepEqual(await writeReview(notes, "", {}), { ok: false, error: "no_gateway" });
});

test("sends model, limits and key to the gateway's messages endpoint", async () => {
  let seen: { url: string; init: RequestInit } | null = null;
  const f = (async (url: string, init: RequestInit) => {
    seen = { url, init };
    return new Response(JSON.stringify({ content: [{ type: "text", text: "{}" }] }));
  }) as unknown as typeof fetch;
  await writeReview(notes, "Designer", env, f);
  assert.ok(seen);
  const s = seen as { url: string; init: RequestInit };
  assert.equal(s.url, "https://gateway.test/v1/messages");
  const body = JSON.parse(String(s.init.body));
  assert.equal(body.model, "claude-haiku-5-5");
  assert.equal(body.max_tokens, 8000);
  assert.equal(body.output_config.effort, "low");
  assert.equal(body.output_config.format.type, "json_schema");
  assert.deepEqual(body.output_config.format.schema.required, ["headline", "themes", "growth", "nextYear"]);
  assert.ok(body.messages[0].content.includes("My role: Designer"));
});

test("upstream failure is reported", async () => {
  assert.deepEqual(await writeReview(notes, "", env, reply("x", 500)), { ok: false, error: "upstream" });
});

test("verified review comes back with counts", async () => {
  const json = JSON.stringify({ headline: "Better onboarding", themes: [{ title: "Growth", wins: [
    { claim: "I shipped the new onboarding flow.", impact: "More people finished setup.", receipts: ["Sign-ups that finished setup went from 41% to 63%"] },
    { claim: "I doubled revenue.", impact: "", receipts: ["revenue doubled this year"] },
  ] }], growth: [], nextYear: [] });
  const r = await writeReview(notes, "", env, reply(json));
  assert.equal(r.ok, true);
  if (r.ok) { assert.equal(r.review.kept, 1); assert.equal(r.review.dropped, 1); }
});

test("a review with no real receipts is refused", async () => {
  const json = JSON.stringify({ headline: "x", themes: [{ title: "y", wins: [{ claim: "z", impact: "", receipts: ["never said this at all"] }] }] });
  assert.deepEqual(await writeReview(notes, "", env, reply(json)), { ok: false, error: "nothing_verified" });
});

test("a cut-off or declined answer is never used", async () => {
  const good = JSON.stringify({ headline: "x", themes: [{ title: "y", wins: [{ claim: "I shipped it.", impact: "", receipts: ["Sign-ups that finished setup went from 41% to 63%"] }] }], growth: [], nextYear: [] });
  for (const stop of ["max_tokens", "refusal"]) {
    const f = (async () => new Response(JSON.stringify({ content: [{ type: "text", text: good }], stop_reason: stop }))) as unknown as typeof fetch;
    assert.deepEqual(await writeReview(notes, "", env, f), { ok: false, error: "unreadable" });
  }
});
