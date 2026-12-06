// Finds where each receipt sits in the original notes, using the same loose match as the server check
// (letters and digits only, any case), so a quote the server accepted can always be highlighted.
export type Mark = { start: number; end: number; theme: number; win: number; receipt: number };

type Index = { text: string; map: number[] };

export function indexNotes(notes: string): Index {
  let text = "";
  const map: number[] = [];
  const chars = Array.from(notes);
  let pos = 0;
  for (const ch of chars) {
    const n = ch.normalize("NFKC").toLowerCase();
    for (const c of n) {
      if (/[\p{L}\p{N}]/u.test(c)) { text += c; map.push(pos); }
      else if (text.length && text[text.length - 1] !== " ") { text += " "; map.push(pos); }
    }
    pos += ch.length;
  }
  return { text, map };
}

const norm = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Start and end (exclusive) in the original notes, or null. Ends on the last letter or digit of the quote. */
export function locate(idx: Index, quote: string, from = 0): { start: number; end: number } | null {
  const q = norm(quote);
  if (!q) return null;
  const at = idx.text.indexOf(q, from);
  if (at < 0) return null;
  const lastNorm = at + q.length - 1;
  const lastOrig = idx.map[lastNorm];
  return { start: idx.map[at], end: lastOrig + 1 };
}

/** Every receipt located once, overlaps removed (first one wins), sorted by position. */
export function marksFor(notes: string, themes: { wins: { receipts: string[] }[] }[]): Mark[] {
  const idx = indexNotes(notes);
  const out: Mark[] = [];
  themes.forEach((t, ti) => t.wins.forEach((w, wi) => w.receipts.forEach((r, ri) => {
    const hit = locate(idx, r);
    if (hit && !out.some((m) => hit.start < m.end && m.start < hit.end)) out.push({ ...hit, theme: ti, win: wi, receipt: ri });
  })));
  return out.sort((a, b) => a.start - b.start);
}

/** Splits notes into plain and marked pieces for rendering. */
export function segments(notes: string, marks: Mark[]): { text: string; mark?: Mark }[] {
  const out: { text: string; mark?: Mark }[] = [];
  let at = 0;
  for (const m of marks) {
    if (m.start > at) out.push({ text: notes.slice(at, m.start) });
    out.push({ text: notes.slice(m.start, m.end), mark: m });
    at = m.end;
  }
  if (at < notes.length) out.push({ text: notes.slice(at) });
  return out;
}
