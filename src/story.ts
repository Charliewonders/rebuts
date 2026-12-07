// "Your year" story: a short set of receipt slips made from a review, and a canvas renderer that saves
// any slip as a 1080 x 1350 image (the portrait size most social apps show uncropped).
// The last slip is the one people share: claims, receipts, and "made up: 0" under a CHECKED stamp.
import type { Checked } from "../netlify/lib/receipts.ts";

export type Card =
  | { kind: "cover"; kicker: string; title: string }
  | { kind: "theme"; kicker: string; title: string; mark: number; count: number; lines: string[]; quote?: string }
  | { kind: "list"; kicker: string; title: string; lines: string[] }
  | { kind: "total"; kicker: string; title: string; claims: number; receipts: number };

export function storyCards(r: Checked): Card[] {
  const receipts = r.themes.reduce((n, t) => n + t.wins.reduce((k, w) => k + w.receipts.length, 0), 0);
  const cards: Card[] = [{ kind: "cover", kicker: "My year, with receipts", title: r.headline || "My year" }];
  r.themes.forEach((t, i) => {
    const top = t.wins[0];
    cards.push({
      kind: "theme",
      kicker: t.wins.length === 1 ? "1 win" : `${t.wins.length} wins`,
      title: t.title,
      mark: i % 6,
      count: t.wins.reduce((k, w) => k + w.receipts.length, 0),
      lines: top ? [top.claim, ...(t.wins[1] ? [t.wins[1].claim] : [])] : [],
      quote: top?.receipts[0],
    });
  });
  if (r.growth.length) cards.push({ kind: "list", kicker: "Growth", title: "What I got better at", lines: r.growth });
  if (r.nextYear.length) cards.push({ kind: "list", kicker: "Next", title: "Next year", lines: r.nextYear });
  cards.push({ kind: "total", kicker: "Made with Rebuts", title: `${r.kept} ${r.kept === 1 ? "claim" : "claims"}. Every one has a receipt.`, claims: r.kept, receipts });
  return cards;
}

const PAGE = "#e9e7e1", PAPER = "#f7f6f2", INK = "#1c1c1f", SOFT = "#4a4a50", STAMP = "#b3261e", FADED = "#5e62a0";
const MARKS = ["#ffe066", "#aeeec8", "#ffc6de", "#c4dcfb", "#ffd4ab", "#dcd4fb"];
const DISP = '"Big Shoulders Display Variable", "Arial Narrow", sans-serif';
const TEXT = '"Figtree Variable", system-ui, sans-serif';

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

/** Paper with a torn bottom edge, inset on the grey page. */
function paper(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const teeth = 20, tw = w / teeth, th = 26;
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h);
  for (let i = teeth; i > 0; i--) { ctx.lineTo(x + (i - 0.5) * tw, y + h + th); ctx.lineTo(x + (i - 1) * tw, y + h); }
  ctx.closePath();
  ctx.fill();
}

function stamp(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-8 * Math.PI / 180);
  ctx.strokeStyle = STAMP; ctx.fillStyle = STAMP;
  ctx.lineWidth = 7; ctx.beginPath(); ctx.roundRect(-190, -76, 380, 152, 20); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(-172, -58, 344, 116, 10); ctx.stroke();
  ctx.font = `700 84px ${DISP}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("CHECKED", 0, 4);
  ctx.restore();
}

export async function cardImage(card: Card): Promise<Blob> {
  const W = 1080, H = 1350, M = 72, P = 72;
  await Promise.all([document.fonts.load(`700 120px ${DISP}`), document.fonts.load(`400 44px ${TEXT}`), document.fonts.load(`700 32px ${TEXT}`), document.fonts.load(`italic 400 30px ${TEXT}`)]);
  const c = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = PAGE; ctx.fillRect(0, 0, W, H);
  const px = M, py = M, pw = W - 2 * M, ph = H - 2 * M - 30;
  paper(ctx, px, py, pw, ph);
  const L = px + P, R = px + pw - P, width = R - L;
  ctx.textBaseline = "top";
  let y = py + P;

  ctx.fillStyle = SOFT; ctx.font = `700 30px ${TEXT}`;
  ctx.letterSpacing = "3px";
  ctx.fillText(card.kicker.toUpperCase(), L, y);
  ctx.letterSpacing = "0px";
  y += 72;

  const title = (size: number, max: number) => {
    let s = size;
    ctx.font = `700 ${s}px ${DISP}`;
    let lines = wrap(ctx, card.title.toUpperCase(), width);
    while (lines.length > max && s > 72) { s -= 8; ctx.font = `700 ${s}px ${DISP}`; lines = wrap(ctx, card.title.toUpperCase(), width); }
    ctx.fillStyle = INK;
    for (const l of lines) { ctx.fillText(l, L, y); y += s * 0.92; }
  };

  if (card.kind === "cover") {
    // Bottom-aligned above the brand: shrink until the headline fits the space under the kicker.
    const room = py + ph - P - 40 - 72 - y;
    let s = 168, lines: string[] = [];
    for (; s >= 64; s -= 8) { ctx.font = `700 ${s}px ${DISP}`; lines = wrap(ctx, card.title.toUpperCase(), width); if (lines.length * s * 0.92 <= room) break; }
    y = py + ph - P - 40 - 56 - lines.length * s * 0.92;
    ctx.fillStyle = INK;
    for (const l of lines) { ctx.fillText(l, L, y); y += s * 0.92; }
  } else if (card.kind === "total") {
    title(96, 3);
    y += 56;
    ctx.font = `700 92px ${DISP}`;
    const rows: [string, string, string][] = [["CLAIMS", String(card.claims), INK], ["RECEIPTS", String(card.receipts), INK], ["MADE UP", "0", STAMP]];
    for (const [k, v, col] of rows) {
      ctx.fillStyle = INK; ctx.textAlign = "left"; ctx.fillText(k, L, y);
      ctx.fillStyle = col; ctx.textAlign = "right"; ctx.fillText(v, R, y);
      y += 100;
    }
    ctx.textAlign = "left";
    stamp(ctx, W / 2, y + 110);
    // the same barcode the printed review ends with, drawn from the words on this slip
    let h = 2166136261;
    for (const ch of card.title) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    let bx = W / 2 - 200;
    const top = y + 250;
    ctx.fillStyle = INK;
    for (let i = 0; i < 200 && bx < W / 2 + 200; i++) {
      h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0;
      const w = (1 + (h % 3)) * 3, gap = (1 + ((h >>> 4) % 2)) * 3;
      if (i % 2 === 0) ctx.fillRect(bx, top, w, 70);
      bx += w + gap;
    }
  } else {
    if (card.kind === "theme") {
      ctx.fillStyle = MARKS[card.mark]; ctx.beginPath(); ctx.roundRect(L, y + 18, 36, 36, 6); ctx.fill();
      ctx.fillStyle = STAMP; ctx.font = `700 72px ${DISP}`; ctx.textAlign = "right";
      ctx.fillText(`×${card.count}`, R, y); ctx.textAlign = "left";
      y += 96;
    }
    title(120, 4);
    y += 40;
    ctx.font = `400 44px ${TEXT}`; ctx.fillStyle = INK;
    for (const item of card.lines) {
      for (const l of wrap(ctx, item, width)) { if (y > py + ph - 380) break; ctx.fillText(l, L, y); y += 60; }
      y += 24;
    }
    if (card.kind === "theme" && card.quote && y < py + ph - 300) {
      ctx.font = `400 36px ${TEXT}`;
      const q = wrap(ctx, card.quote, width - 40).slice(0, 4);
      ctx.fillStyle = FADED; ctx.fillRect(L, y, 6, q.length * 54);
      for (const l of q) {
        ctx.fillStyle = MARKS[card.mark]; ctx.fillRect(L + 28, y + 2, ctx.measureText(l).width + 12, 48);
        ctx.fillStyle = INK; ctx.fillText(l, L + 34, y + 6); y += 54;
      }
    }
  }

  // brand, bottom of the slip
  const by = py + ph - P - 40;
  ctx.fillStyle = INK; ctx.font = `700 48px ${DISP}`; ctx.fillText("REBUTS", L, by);
  const bw = ctx.measureText("REBUTS ").width;
  ctx.fillStyle = SOFT; ctx.font = `italic 400 30px ${TEXT}`; ctx.fillText("receipts", L + bw, by + 14);
  return new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
}
