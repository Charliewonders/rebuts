import { test } from "node:test";
import assert from "node:assert/strict";
import { shareMeta, withMeta } from "./meta.ts";

const page = `<html><head><title>Receipts</title><meta name="description" content="x" /><meta property="og:title" content="x" /><meta property="og:description" content="x" /></head><body></body></html>`;
const share = { review: { headline: 'Shipped <b>"big"</b> things', themes: [{ title: "Growth", wins: [] }], growth: [], nextYear: [], kept: 3, dropped: 0 }, withReceipts: false, created: 0, until: 1 };

test("share meta uses the headline and claim count", () => {
  const m = shareMeta(share);
  assert.ok(m.title.startsWith('Shipped <b>"big"</b> things'));
  assert.ok(m.description.startsWith("3 claims"));
});

test("withMeta escapes HTML and marks shares noindex", () => {
  const out = withMeta(page, shareMeta(share), "https://receipts.test/r/abc");
  assert.ok(out.includes("<title>Shipped &lt;b&gt;&quot;big&quot;&lt;/b&gt; things | Receipts</title>"));
  assert.ok(!out.includes("<b>"));
  assert.ok(out.includes('name="robots" content="noindex"'));
  assert.ok(out.includes('og:url" content="https://receipts.test/r/abc"'));
});
