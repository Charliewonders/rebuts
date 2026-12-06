// Builds the privacy review pack for the owner's lawyer: the live wording of /privacy, the facts
// behind each line (from the code), and the gaps a lawyer usually needs filled. Output: PDF.
import { preview } from "vite";
import { chromium } from "playwright-core";

const server = await preview({ preview: { port: 4177, strictPort: true }, logLevel: "error" });
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage();
await p.goto("http://localhost:4177/privacy");
const policy = await p.locator("article.prose").innerHTML();

const facts = [
  ["Notes and role the user pastes", "Sent once to our Netlify Function, then to Anthropic (Claude Haiku) through Netlify AI Gateway", "Not stored by us. Anthropic and Netlify retention per their own terms (not verified by us)", "netlify/lib/gateway.ts, handlers.ts"],
  ["Finished review (claims and short quotes, no full notes)", "Netlify Blobs", "Held 30 minutes for optional sharing; deleted by the daily sweep on the next day the site is used", "netlify/lib/shares.ts, sweep.ts"],
  ["Shared review (quotes removed unless the user opts in)", "Netlify Blobs, readable by anyone with the random link", "30 days, or until the author deletes it; expired ones removed by the daily sweep", "shares.ts"],
  ["Daily usage count", "Netlify Blobs, key = SHA-256 of IP address + date (truncated). Raw IP never stored", "Past days deleted by the daily sweep", "netlify/lib/quota.ts, sweep.ts"],
  ["Share delete key", "User's own browser (localStorage) only; server keeps only its SHA-256 hash", "Until the user clears browser data", "src/share.ts"],
  ["Request logs", "Netlify (host), standard web server logs", "Per Netlify's policy; not controlled by us", "n/a"],
  ["Cookies, analytics, ads, tracking", "None", "n/a", "No such code in the repo"],
];

const gaps = [
  ["Who the data controller is", "The page names no person or business, and no postal or email contact. GDPR Art. 13(1)(a) and many other laws require this.", "Owner to decide what name and contact to publish."],
  ["Legal basis for processing", "Not stated. Likely candidates: performance of a service the user requests (writing the review) and legitimate interest (abuse limits). Lawyer to confirm.", "Lawyer"],
  ["User rights", "No section on access, deletion, objection, or the right to complain to a supervisory authority.", "Lawyer to word; owner to name a contact route."],
  ["International transfers", "Netlify and Anthropic are US companies. Transfer mechanism (for example the EU-US Data Privacy Framework or SCCs) not stated.", "Lawyer to check each processor's terms."],
  ["Processor terms", "We rely on Netlify's and Anthropic's terms, reached through Netlify AI Gateway. Whether Anthropic retains prompts sent through the gateway, and for how long, is not verified.", "Lawyer to read Netlify AI Gateway and Anthropic commercial terms."],
  ["Special category data", "Users may paste health or other sensitive details about themselves or colleagues. The page asks them not to; no technical block exists.", "Lawyer to advise if a warning is enough."],
  ["Third-party personal data", "Notes may name colleagues. Shares can expose those names if quotes are included.", "Lawyer to advise on wording."],
  ["Children", "No minimum age stated. The app is aimed at working adults.", "Lawyer to advise if an age line is needed."],
  ["localStorage (ePrivacy / PECR)", "One key per share link, stored only when the user makes a link, used only to let them delete it. Arguably strictly necessary.", "Lawyer to confirm no consent banner is needed."],
  ["Terms of use", "None exist. AI-written content, no warranty, acceptable use and takedown are not covered.", "Lawyer to advise whether a short terms page is needed."],
  ["Governing law and jurisdiction", "Not stated; depends on where the owner lives.", "Owner and lawyer."],
];

const row = (cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { font: 11pt/1.5 "Segoe UI", system-ui, sans-serif; color: #172033; margin: 0; }
  h1 { font-size: 22pt; margin: 0 0 4pt; } h2 { font-size: 14pt; margin: 18pt 0 6pt; } h3 { font-size: 11.5pt; margin: 12pt 0 4pt; }
  p, li { max-width: 170mm; } table { border-collapse: collapse; width: 100%; font-size: 9.5pt; }
  th, td { text-align: left; vertical-align: top; padding: 5pt 6pt; border: 1px solid #cbd5e1; } th { background: #f1f5f9; }
  .policy { background: #f8fafc; padding: 10pt 14pt; border-radius: 6pt; } .policy a { color: #2348c4; }
  .note { background: #fff8d6; padding: 8pt 12pt; border-radius: 6pt; }
</style></head><body>
<h1>Receipts: privacy review pack</h1>
<p>Prepared 6 December 2026 for the owner's lawyer. Receipts is a free web app (entry to Netlify Unwrapped 2026) that turns a person's notes about their work year into a self-review, where every claim must quote the notes.</p>
<p class="note"><strong>Status:</strong> the privacy page below is a plain-language draft written by the build team. It has not been reviewed by a lawyer. Every factual line was checked against the code; section 3 lists what the draft does not yet cover. The site is planned to go live on Netlify before 14 December 2026 and must stay public until 31 December 2026.</p>
<h2>1. The draft privacy page (as served at /privacy)</h2>
<div class="policy">${policy}</div>
<h2>2. The facts behind it (from the code)</h2>
<table><tr><th>Data</th><th>Where it goes</th><th>How long</th><th>Code</th></tr>${facts.map(row).join("")}</table>
<p>Processors: Netlify, Inc. (hosting, functions, storage, AI Gateway) and Anthropic PBC (AI model, reached through Netlify AI Gateway). No other third parties, no analytics.</p>
<h2>3. What the draft does not cover yet (for your advice)</h2>
<table><tr><th>Topic</th><th>Current state</th><th>Who decides</th></tr>${gaps.map(row).join("")}</table>
<h2>4. Questions for you</h2>
<ol>
<li>What must be added for users in the EU, UK and US (and the owner's own country) before launch?</li>
<li>Is a separate terms of use page needed for a free, no-account hackathon entry?</li>
<li>Is the warning about sensitive and third-party data enough, or should the app block or detect it?</li>
<li>Can the page say "we do not save your notes" given that Netlify and Anthropic process them? Suggested wording welcome.</li>
<li>Please mark up the wording directly; the build team will apply it word for word and send back the updated page.</li>
</ol>
</body></html>`;
await p.setContent(html);
await p.pdf({ path: "reports/Receipts-privacy-review-pack-2026-12-06.pdf", format: "A4", margin: { top: "18mm", bottom: "18mm", left: "16mm", right: "16mm" }, printBackground: true });
await b.close(); await new Promise((r) => server.httpServer.close(r));
console.log("written"); process.exit(0);
