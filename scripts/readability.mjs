// Reading level of every public page's visible text (Flesch-Kincaid grade). Target: grade 8 or lower.
// Run after `npm run build`: node --experimental-strip-types scripts/readability.mjs
import { preview } from "vite";
import { chromium } from "playwright-core";

const syllables = (w) => {
  w = w.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  return Math.max(1, (w.match(/[aeiouy]{1,2}/g) || []).length);
};
const grade = (text) => {
  const sentences = text.split(/[.!?\n]+/).map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 3);
  const words = sentences.flatMap((s) => s.split(/\s+/)).filter((w) => /[a-z]/i.test(w));
  const syl = words.reduce((n, w) => n + syllables(w), 0);
  return { grade: 0.39 * (words.length / sentences.length) + 11.8 * (syl / words.length) - 15.59, words: words.length, sentences: sentences.length };
};

const server = await preview({ preview: { port: 4176, strictPort: true }, logLevel: "error" });
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage();
const rows = [];
for (const [name, path, prep] of [["Home", "/"], ["Sample review", "/", "sample"], ["Privacy", "/privacy"], ["How it's built", "/how"], ["Not found", "/x"]]) {
  await p.goto("http://localhost:4176" + path);
  if (prep) await p.locator(".hero").getByRole("button", { name: "Try a sample year" }).click();
  // the sample review's own text is made-up user content, so score only the interface copy around it
  const text = await p.evaluate((prep) => {
    const clone = document.body.cloneNode(true);
    if (prep) clone.querySelectorAll(".theme, .lists, .notes-read, .specimen").forEach((n) => n.remove());
    return clone.innerText;
  }, prep);
  const g = grade(text);
  rows.push(`${name.padEnd(14)} grade ${g.grade.toFixed(1).padStart(4)}  (${g.words} words, ${g.sentences} sentences)  ${g.grade <= 8 ? "PASS" : "FAIL"}`);
}
console.log(rows.join("\n"));
await b.close(); await new Promise((r) => server.httpServer.close(r)); process.exit(0);
