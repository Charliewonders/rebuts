// Keyboard-only walk through the whole app on the production build, with the real security headers.
// No mouse at all: Tab, Shift+Tab, Enter, Space and Escape. Also fails on any blocked resource (CSP)
// and on any focused control without a visible focus ring.
// Run `npm run build` first, then: node --experimental-strip-types scripts/e2e.mjs
import { spawn } from "node:child_process";
import { preview } from "vite";
import { chromium } from "playwright-core";

const api = spawn(process.execPath, ["--experimental-strip-types", "scripts/dev-server.ts"], { stdio: "ignore", env: { ...process.env, PORT: "8787" } });
const server = await preview({ preview: { port: 4175, strictPort: true }, logLevel: "error" });
const BASE = "http://localhost:4175";
for (let i = 0; i < 40; i++) { try { if ((await fetch(BASE + "/api/share/x")).status) break; } catch {} await new Promise((r) => setTimeout(r, 250)); }
const { SAMPLE_NOTES } = await import("../src/sample.ts");

const browser = await chromium.launch({ channel: "msedge" });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ["clipboard-read", "clipboard-write"] });
await ctx.addInitScript(() => {
  window.__csp = [];
  document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(`${e.violatedDirective} blocked ${e.blockedURI || "inline"}`));
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

const results = [];
const step = async (name, fn) => {
  try { await fn(); results.push(["ok", name]); }
  catch (e) { results.push(["FAIL", `${name}: ${e.message.split("\n")[0]}`]); }
};
const check = (cond, msg) => { if (!cond) throw new Error(msg); };
const noRing = new Set();

/** What the focused element is: its accessible-ish name, tag and whether a focus ring shows. */
const focused = () => page.evaluate(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return { name: "", tag: "body", ring: true };
  const cs = getComputedStyle(el);
  const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== "none";
  const name = (el.getAttribute("aria-label") || el.labels?.[0]?.textContent || el.textContent || "").trim().replace(/\s+/g, " ");
  return { name, tag: el.tagName.toLowerCase(), ring };
});

/** Press Tab until the focused control's name contains `text` (or matches a tag). */
async function tabTo(text, { back = false, max = 150 } = {}) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
    const f = await focused();
    if (f.tag !== "body" && !f.ring) noRing.add(`${f.tag} "${f.name.slice(0, 40)}"`);
    if (typeof text === "string" ? f.name.includes(text) : text(f)) return f;
  }
  throw new Error(`could not reach "${text}" with the keyboard`);
}
const visible = (t) => page.getByText(t, { exact: false }).first().waitFor({ state: "visible", timeout: 8000 });

await step("home page sends the security headers", async () => {
  const res = await page.goto(BASE + "/");
  const h = res.headers();
  for (const k of ["content-security-policy", "strict-transport-security", "x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy"]) check(h[k], `missing ${k}`);
  await page.waitForTimeout(1500);
});

await step("first Tab reaches the skip link, Enter jumps to the notes", async () => {
  await page.keyboard.press("Tab");
  check((await focused()).name.includes("Skip to your notes"), "skip link is not first");
  await page.keyboard.press("Enter");
  check(await page.evaluate(() => location.hash === "#work"), "did not jump to #work");
});

await step("too-short notes show a clear error", async () => {
  await tabTo("Your role");
  await page.keyboard.type("Product designer");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Shipped some things.");
  await tabTo("Write my review");
  await page.keyboard.press("Enter");
  await visible("Add a bit more");
});

await step("write a review with the keyboard only", async () => {
  await tabTo((f) => f.tag === "textarea", { back: true });
  await page.keyboard.press("Control+A");
  await page.keyboard.insertText(SAMPLE_NOTES);
  await tabTo("Write my review");
  await page.keyboard.press("Enter");
  await visible("Copy review");
});

await step("a receipt jumps to its highlight in the notes", async () => {
  await tabTo("Show this quote in your notes");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  check(await page.locator("mark.is-active").count() === 1, "no highlight became active");
});

await step("copy review", async () => {
  await tabTo("Copy review");
  await page.keyboard.press("Enter");
  await visible("Copied");
});

await step("story opens, moves to the next card, and Escape returns focus", async () => {
  await tabTo("See it as a story");
  await page.keyboard.press("Enter");
  check(await page.evaluate(() => document.querySelector("dialog")?.open && document.querySelector("dialog").contains(document.activeElement)), "focus is not inside the open story");
  await tabTo("Next card");
  await page.keyboard.press("Enter");
  await visible("Card 2 of");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  check(await page.evaluate(() => !document.querySelector("dialog")?.open), "story did not close");
  check((await focused()).name.includes("See it as a story"), "focus did not return to the story button");
});

let shareUrl = "";
await step("make a share link with quotes, then delete it", async () => {
  await tabTo("Include the quotes");
  await page.keyboard.press("Space");
  check(await page.locator('input[type="checkbox"]').isChecked(), "Space did not tick the box");
  await tabTo("Create share link");
  await page.keyboard.press("Enter");
  await page.locator("#share-url").waitFor({ timeout: 8000 });
  shareUrl = await page.locator("#share-url").inputValue();
  await tabTo("Delete this link");
  await page.keyboard.press("Enter");
  await visible("Link deleted");
});

await step("a deleted link says so", async () => {
  await page.goto(shareUrl);
  await visible("its author deleted it");
});

await step("privacy, how-it's-built and an unknown page load", async () => {
  await page.goto(BASE + "/privacy");
  await visible("Your notes and your privacy");
  await page.goto(BASE + "/how");
  await visible("How Rebuts is built");
  await visible("Not in the notes. Dropped.");
  await page.goto(BASE + "/no-such-page");
  await visible("This page is not here");
});

const csp = await page.evaluate(() => window.__csp);
results.push([csp.length ? "FAIL" : "ok", `nothing blocked by the security policy${csp.length ? ": " + csp.join("; ") : ""}`]);
results.push([noRing.size ? "FAIL" : "ok", `every focused control shows a focus ring${noRing.size ? ": " + [...noRing].join(", ") : ""}`]);
results.push([errors.length ? "FAIL" : "ok", `no page errors${errors.length ? ": " + errors.join("; ") : ""}`]);

for (const [s, n] of results) console.log(`${s === "ok" ? "PASS" : "FAIL"}  ${n}`);
const failed = results.filter(([s]) => s !== "ok").length;
console.log(`\n${results.length - failed} of ${results.length} passed`);
await browser.close();
await new Promise((r) => server.httpServer.close(r));
api.kill();
process.exit(failed ? 1 : 0);
