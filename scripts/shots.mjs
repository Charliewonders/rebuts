// Builds nothing: run `npm run build` first. Starts the local API (fake model) and the production
// preview, then photographs each screen at phone, tablet and desktop widths in light and dark,
// and runs axe on each. Usage: node scripts/shots.mjs [outDir]
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { preview } from "vite";
import { chromium } from "playwright-core";

const out = process.argv[2] ?? "reports/shots";
mkdirSync(out, { recursive: true });
const api = spawn(process.execPath, ["--experimental-strip-types", "scripts/dev-server.ts"], { stdio: "ignore", env: { ...process.env, RECEIPTS_NO_VISITOR_LIMIT: "1" } });
const server = await preview({ preview: { port: 4173, strictPort: true }, logLevel: "error" });
const BASE = "http://localhost:4173";
for (let i = 0; i < 40; i++) { try { if ((await fetch(BASE + "/api/share/x")).status) break; } catch {} await new Promise((r) => setTimeout(r, 250)); }
const axe = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const { SAMPLE_NOTES } = await import("../src/sample.ts");

const browser = await chromium.launch({ channel: "msedge" });
const problems = [];
const widths = [["320", 320, 640], ["360", 360, 780], ["390", 390, 844], ["768", 768, 1024], ["1024", 1024, 768], ["1280", 1280, 800], ["1536", 1536, 864]];
for (const scheme of ["light", "dark"]) {
  for (const [name, width, height] of widths) {
    // bypassCSP lets axe be injected; the page's own policy is tested in scripts/e2e.mjs.
    const ctx = await browser.newContext({ bypassCSP: true, viewport: { width, height }, colorScheme: scheme, deviceScaleFactor: 1, permissions: ["clipboard-read", "clipboard-write"] });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => problems.push(`${name}/${scheme} page error: ${e.message}`));
    const shot = async (label) => {
      await page.addScriptTag({ content: axe });
      const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] })).violations.map((v) => `${v.id} (${v.nodes.length})`));
      if (r.length) problems.push(`${label}-${name}-${scheme}: ${r.join(", ")}`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      if (overflow) problems.push(`${label}-${name}-${scheme}: horizontal scroll`);
      await page.screenshot({ path: `${out}/${label}-${name}-${scheme}.png`, fullPage: true });
    };
    await page.goto(BASE + "/");
    await page.waitForTimeout(2200);
    await shot("home");
    await page.getByRole("button", { name: "Write my review" }).click();
    await shot("error-short");
    await page.getByLabel("What happened at work this year").fill(SAMPLE_NOTES);
    await page.getByRole("button", { name: "Write my review" }).click();
    await page.getByRole("heading", { name: "A year of steady, visible work" }).waitFor();
    await shot("live-review");
    await page.getByLabel("Include the quotes from my notes").check();
    await page.getByRole("button", { name: "Create share link" }).click();
    const url = await page.getByLabel("Your link").inputValue();
    await page.goto(url);
    await page.getByText("A shared self-review").waitFor();
    await shot("shared");
    await page.getByRole("button", { name: "See it as a story" }).click();
    await page.getByRole("button", { name: "Next card" }).click();
    await page.waitForTimeout(300);
    await shot("story");
    await page.keyboard.press("Escape");
    await page.goto(BASE + "/r/doesnotexist123");
    await page.getByText("This review is not here").waitFor();
    await shot("gone");
    await page.goto(BASE + "/privacy");
    await shot("privacy");
    await page.goto(BASE + "/how");
    await page.waitForTimeout(300);
    await shot("how");
    await page.goto(BASE + "/no-such-page");
    await shot("not-found");
    await page.goto(BASE + "/");
    await page.locator(".hero").getByRole("button", { name: "Try a sample year" }).click();
    await page.waitForTimeout(2200);
    await page.locator(".receipt").first().click();
    await page.waitForTimeout(600);
    await shot("sample");
    await ctx.close();
  }
}
await browser.close();
api.kill();
await new Promise((r) => server.httpServer.close(r));
console.log(problems.length ? problems.join("\n") : "No axe problems, no horizontal scroll, no page errors.");
process.exit(0);
