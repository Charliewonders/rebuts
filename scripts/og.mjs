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
  const DISP = '"Big Shoulders Display Variable"', TEXT = '"Figtree Variable"';
  await Promise.all([document.fonts.load(`700 150px ${DISP}`), document.fonts.load(`400 30px ${TEXT}`), document.fonts.load(`700 24px ${TEXT}`), document.fonts.load(`italic 400 26px ${TEXT}`)]);
  const c = Object.assign(document.createElement("canvas"), { width: 1200, height: 630 });
  const x = c.getContext("2d");
  x.fillStyle = "#e9e7e1"; x.fillRect(0, 0, 1200, 630);
  x.textBaseline = "top";
  // headline
  x.fillStyle = "#1c1c1f"; x.font = `700 44px ${DISP}`; x.fillText("REBUTS", 72, 64);
  const bw = x.measureText("REBUTS ").width;
  x.fillStyle = "#4a4a50"; x.font = `italic 400 26px ${TEXT}`; x.fillText("receipts", 72 + bw, 76);
  x.font = `700 150px ${DISP}`;
  x.fillStyle = "#1c1c1f"; x.fillText("YOUR YEAR,", 72, 160);
  x.fillStyle = "#b3261e"; x.fillText("WITH RECEIPTS.", 72, 296);
  x.fillStyle = "#4a4a50"; x.font = `400 30px ${TEXT}`;
  x.fillText("A self-review where every claim quotes your own notes.", 72, 486);
  // the slip
  x.save(); x.translate(860, 70); x.rotate(-1.5 * Math.PI / 180);
  const w = 290, h = 430, teeth = 12, tw = w / teeth;
  x.fillStyle = "#f7f6f2"; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, h);
  for (let i = teeth; i > 0; i--) { x.lineTo((i - 0.5) * tw, h + 14); x.lineTo((i - 1) * tw, h); }
  x.closePath(); x.fill();
  x.fillStyle = "#1c1c1f"; x.font = `700 34px ${DISP}`; x.textAlign = "center"; x.fillText("REBUTS", w / 2, 30);
  x.textAlign = "left"; x.font = `700 46px ${DISP}`;
  const rows = [["CLAIMS", "7", "#1c1c1f"], ["RECEIPTS", "11", "#1c1c1f"], ["MADE UP", "0", "#b3261e"]];
  let y = 110;
  for (const [k, v, col] of rows) { x.fillStyle = "#1c1c1f"; x.textAlign = "left"; x.fillText(k, 28, y); x.fillStyle = col; x.textAlign = "right"; x.fillText(v, w - 28, y); y += 58; }
  x.textAlign = "center";
  x.translate(w / 2, 340); x.rotate(-8 * Math.PI / 180);
  x.strokeStyle = "#b3261e"; x.fillStyle = "#b3261e"; x.lineWidth = 4; x.beginPath(); x.roundRect(-104, -40, 208, 80, 10); x.stroke();
  x.lineWidth = 2; x.beginPath(); x.roundRect(-94, -30, 188, 60, 6); x.stroke();
  x.font = `700 44px ${DISP}`; x.textBaseline = "middle"; x.fillText("CHECKED", 0, 2);
  x.restore();
  return c.toDataURL("image/png");
});
writeFileSync("public/og.png", Buffer.from(data.split(",")[1], "base64"));
await browser.close();
await new Promise((r) => server.httpServer.close(r));
console.log("public/og.png written");
process.exit(0);
