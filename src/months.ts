// "Your year, to scale": puts each receipt on the month it came from. A receipt belongs to the last
// month named before it in the notes ("March: shipped the new flow..."). A month only counts when it opens
// a line (within its first two words, so "In March we..." counts but "...done by November" does not), and it
// must start with a capital letter, so "may" the verb is never read as May. Fewer than two months: no strip.
import type { Mark } from "./highlight.ts";

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const FIND = /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\b\.?/g;

export type MonthWin = { theme: number; win: number };
export type YearShape = { months: { name: string; short: string; receipts: number; wins: MonthWin[] }[]; undated: number; busiest: number };

/** Where each month is first named, in order of position. */
export function monthMentions(notes: string): { at: number; month: number }[] {
  const out: { at: number; month: number }[] = [];
  for (const m of notes.matchAll(FIND)) {
    const word = m[1].startsWith("Sept") ? "Sep" : m[1];
    const month = word.length > 3 ? MONTHS.indexOf(word) : SHORT.indexOf(word);
    const at = m.index ?? 0;
    const lead = notes.slice(notes.lastIndexOf("\n", at - 1) + 1, at).replace(/^[\s*\-•\d.)]+/, "");
    if (month >= 0 && lead.split(/\s+/).filter(Boolean).length <= 1) out.push({ at, month });
  }
  return out;
}

/** The year's shape, or null when the notes name fewer than two different months. */
export function yearShape(notes: string, marks: Mark[]): YearShape | null {
  const mentions = monthMentions(notes);
  if (new Set(mentions.map((m) => m.month)).size < 2) return null;
  const months = MONTHS.map((name, i) => ({ name, short: SHORT[i], receipts: 0, wins: [] as MonthWin[] }));
  let undated = 0;
  for (const mark of marks) {
    let month = -1;
    for (const m of mentions) { if (m.at <= mark.start) month = m.month; else break; }
    if (month < 0) { undated++; continue; }
    const slot = months[month];
    slot.receipts++;
    if (!slot.wins.some((w) => w.theme === mark.theme && w.win === mark.win)) slot.wins.push({ theme: mark.theme, win: mark.win });
  }
  const busiest = months.reduce((best, m, i) => (m.receipts > months[best].receipts ? i : best), 0);
  return { months, undated, busiest };
}
