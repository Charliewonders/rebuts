import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { API_CSP, PAGE_CSP, headersFile } from "./security.ts";
import { handleShare } from "./handlers.ts";
import { memoryKV } from "./store.ts";

test("the page policy allows only this site, and never inline or eval", () => {
  assert.match(PAGE_CSP, /default-src 'self'/);
  assert.match(PAGE_CSP, /frame-ancestors 'none'/);
  assert.match(PAGE_CSP, /object-src 'none'/);
  assert.doesNotMatch(PAGE_CSP, /unsafe-inline|unsafe-eval|https?:/);
});

test("the page has no inline script or style, so the strict policy cannot break it", () => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/);
  assert.doesNotMatch(html, /<style|\sstyle=/);
});

test("the _headers file covers every page and caches hashed assets for a year", () => {
  const f = headersFile();
  assert.match(f, /^\/\*\n/);
  for (const h of ["Strict-Transport-Security", "X-Content-Type-Options: nosniff", "X-Frame-Options: DENY", "Referrer-Policy: no-referrer", "Permissions-Policy", "Content-Security-Policy: default-src 'self'"]) assert.ok(f.includes(h), h);
  assert.match(f, /\/assets\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
});

test("API answers carry the locked-down policy and are never cached", async () => {
  const res = await handleShare(new Request("https://x.test/api/share/AAAAAAAAAAAAAAAAAAAAAA"), { kv: memoryKV(), env: {}, ip: "1.2.3.4" });
  assert.equal(res.status, 404);
  assert.equal(res.headers.get("content-security-policy"), API_CSP);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("cache-control"), "no-store");
});
