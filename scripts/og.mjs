// Draws the site's link-preview image (1200 x 630) in a browser with the app's own fonts,
// then saves it to public/og.png. Run after `npm run build`: node scripts/og.mjs
import { writeFileSync } from "node:fs";
import { preview } from "vite";
import { chromium } from "playwright-core";

const server = await preview({ preview: { port: 4174, strictPort: true }, logLevel: "error" });
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage();
await page.goto("http://localhost:4174/");
const data = await page.evaluate(async () => {
  const SANS = '"Bricolage Grotesque Variable"', SERIF = '"Literata Variable"';
  await Promise.all([document.fonts.load(`700 120px ${SANS}`), document.fonts.load(`400 34px ${SERIF}`), document.fonts.load(`700 34px ${SANS}`), document.fonts.load(`italic 400 30px ${SERIF}`)]);
  const c = Object.assign(document.createElement("canvas"), { width: 1200, height: 630 });
  const x = c.getContext("2d");
  x.fillStyle = "#f8fafc"; x.fillRect(0, 0, 1200, 630);
  x.textBaseline = "top";
  x.save(); x.translate(80, 76); x.transform(1, 0, -0.2, 1, 0, 0); x.fillStyle = "#ffe45c"; x.fillRect(0, 0, 18, 32); x.restore();
  x.fillStyle = "#172033"; x.font = `700 34px ${SANS}`; x.fillText("Rebuts", 112, 76);
  const bw = x.measureText("Rebuts ").width;
  x.fillStyle = "#475569"; x.font = `italic 400 30px ${SERIF}`; x.fillText("receipts", 112 + bw, 79);
  x.fillStyle = "#172033";
  x.font = `700 112px ${SANS}`;
  x.fillText("Your year,", 80, 170); x.fillText("with receipts.", 80, 282);
  x.font = `400 34px ${SERIF}`;
  const quote = "Drop-off went from 33% to 12%";
  const w = x.measureText(quote).width;
  x.fillStyle = "#ffe45c"; x.fillRect(80, 448, w + 20, 52);
  x.fillStyle = "#172033"; x.fillText(quote, 90, 455);
  x.font = `400 30px ${SERIF}`; x.fillStyle = "#475569";
  x.fillText("A self-review where every claim quotes your own notes.", 80, 532);
  return c.toDataURL("image/png");
});
writeFileSync("public/og.png", Buffer.from(data.split(",")[1], "base64"));
await browser.close();
await new Promise((r) => server.httpServer.close(r));
console.log("public/og.png written");
process.exit(0);
