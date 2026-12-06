// "Your year" story: a short set of cards made from a review, and a canvas renderer that saves any
// card as a 1080 x 1350 image (the portrait size most social apps show uncropped).
import type { Checked } from "../netlify/lib/receipts.ts";

export type Tone = "ink" | "sheet" | `m${number}`;
export type Card = { tone: Tone; kicker: string; title: string; lines: string[]; quote?: string };

export function storyCards(r: Checked): Card[] {
  const cards: Card[] = [{ tone: "ink", kicker: "My year, with receipts", title: r.headline || "My year", lines: [] }];
  r.themes.forEach((t, i) => {
    const top = t.wins[0];
    cards.push({
      tone: `m${i % 6}`,
      kicker: t.wins.length === 1 ? "1 win" : `${t.wins.length} wins`,
      title: t.title,
      lines: top ? [top.claim, ...(t.wins[1] ? [t.wins[1].claim] : [])] : [],
      quote: top?.receipts[0],
    });
  });
  if (r.growth.length) cards.push({ tone: "sheet", kicker: "Growth", title: "What I got better at", lines: r.growth });
  if (r.nextYear.length) cards.push({ tone: "sheet", kicker: "Next", title: "Next year", lines: r.nextYear });
  cards.push({ tone: "ink", kicker: "Made with Rebuts", title: `${r.kept} ${r.kept === 1 ? "claim" : "claims"}. Every one has a receipt.`, lines: [] });
  return cards;
}

const COLORS: Record<string, string> = { ink: "#172033", sheet: "#f8fafc", m0: "#ffe45c", m1: "#a7f0c4", m2: "#ffc2dd", m3: "#bfdbfe", m4: "#ffd3a8", m5: "#ddd3ff" };
const SANS = '"Bricolage Grotesque Variable", system-ui, sans-serif';
const SERIF = '"Literata Variable", Georgia, serif';

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

export async function cardImage(card: Card): Promise<Blob> {
  const W = 1080, H = 1350, P = 96;
  await Promise.all([document.fonts.load(`700 96px ${SANS}`), document.fonts.load(`400 44px ${SANS}`), document.fonts.load(`400 40px ${SERIF}`), document.fonts.load(`italic 400 32px ${SERIF}`)]);
  const c = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = c.getContext("2d")!;
  const dark = card.tone === "ink";
  const ink = dark ? "#f8fafc" : "#172033";
  ctx.fillStyle = COLORS[card.tone] ?? COLORS.sheet;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "top";
  let y = P;
  ctx.fillStyle = ink;
  ctx.font = `700 36px ${SANS}`;
  ctx.fillText(card.kicker, P, y);
  y += 96;
  let size = 104;
  ctx.font = `700 ${size}px ${SANS}`;
  let lines = wrap(ctx, card.title, W - 2 * P);
  while (lines.length > 5 && size > 64) { size -= 8; ctx.font = `700 ${size}px ${SANS}`; lines = wrap(ctx, card.title, W - 2 * P); }
  for (const l of lines) { ctx.fillText(l, P, y); y += size * 1.02; }
  y += 48;
  ctx.font = `400 44px ${SANS}`;
  for (const item of card.lines) {
    for (const l of wrap(ctx, item, W - 2 * P)) { if (y > H - 360) break; ctx.fillText(l, P, y); y += 60; }
    y += 24;
  }
  if (card.quote && y < H - 300) {
    ctx.font = `400 40px ${SERIF}`;
    const q = wrap(ctx, card.quote, W - 2 * P - 32).slice(0, 4);
    ctx.fillStyle = dark ? "#ffe45c" : "rgba(255,255,255,0.75)";
    ctx.fillRect(P, y, W - 2 * P, q.length * 58 + 40);
    ctx.fillStyle = "#172033";
    let qy = y + 20;
    for (const l of q) { ctx.fillText(l, P + 16, qy); qy += 58; }
  }
  // brand mark, bottom left
  ctx.save();
  ctx.translate(P, H - P - 36);
  ctx.transform(1, 0, -0.2, 1, 0, 0);
  ctx.fillStyle = card.tone === "m0" ? "#172033" : "#ffe45c";
  ctx.fillRect(0, 0, 20, 36);
  ctx.restore();
  ctx.fillStyle = ink;
  ctx.font = `700 36px ${SANS}`;
  ctx.fillText("Rebuts", P + 36, H - P - 36);
  const bw = ctx.measureText("Rebuts ").width;
  ctx.font = `italic 400 32px ${SERIF}`;
  ctx.fillText("receipts", P + 36 + bw, H - P - 33);
  return new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
}
