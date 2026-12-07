// The engine: what we ask the model, how we read its answer, and the receipts check.
// Every win must quote the user's own notes. The server checks each quote really appears in the input,
// so the self-review never invents work.

export const LIMITS = {
  minChars: 200,
  maxChars: 20_000,
  maxThemes: 6,
  maxWinsPerTheme: 6,
  maxQuoteChars: 300,
  // Room for the model's thinking plus the JSON. Haiku 5.5 thinks by default, and thinking counts toward
  // this cap: 2,000 cut answers off mid-JSON. 8,000 output tokens on Haiku cost under half a US cent.
  maxOutputTokens: 8_000,
} as const;

export const MODEL = "claude-haiku-5-5";

export type Win = { claim: string; impact: string; receipts: string[] };
export type Theme = { title: string; wins: Win[] };
export type Review = {
  headline: string;
  themes: Theme[];
  growth: string[];
  nextYear: string[];
};
export type Checked = Review & { dropped: number; kept: number };

export type InputProblem = "too_short" | "too_long";

export function checkInput(text: string): InputProblem | null {
  const t = text.trim();
  if (t.length < LIMITS.minChars) return "too_short";
  if (t.length > LIMITS.maxChars) return "too_long";
  return null;
}

/** JSON schema for structured outputs: the API guarantees the reply parses and has this shape. */
export const REVIEW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["headline", "themes", "growth", "nextYear"],
  properties: {
    headline: { type: "string" },
    themes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "wins"],
        properties: {
          title: { type: "string" },
          wins: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["claim", "impact", "receipts"],
              properties: { claim: { type: "string" }, impact: { type: "string" }, receipts: { type: "array", items: { type: "string" } } },
            },
          },
        },
      },
    },
    growth: { type: "array", items: { type: "string" } },
    nextYear: { type: "array", items: { type: "string" } },
  },
} as const;

export function systemPrompt(): string {
  return [
    "You turn a person's raw notes about their work year into an honest self-review.",
    "Rules:",
    "1. Only use facts that are in the notes. Never invent numbers, names, projects or results.",
    "2. Every win needs 1 to 3 receipts. A receipt is an exact, word-for-word quote copied from the notes, at most 300 characters.",
    "3. Group wins into 2 to 6 themes with short, plain titles.",
    "4. Write claims in the first person, plain words, no buzzwords, no em dashes.",
    "5. 'impact' says why the win mattered, only from what the notes say. If the notes do not say, write an empty string.",
    "6. 'growth' lists up to 3 things the person learned or got better at, from the notes.",
    "7. 'nextYear' lists up to 3 goals the notes point to.",
    "Reply with JSON only, no other text, in this shape:",
    '{"headline": string, "themes": [{"title": string, "wins": [{"claim": string, "impact": string, "receipts": [string]}]}], "growth": [string], "nextYear": [string]}',
  ].join("\n");
}

export function userPrompt(notes: string, role: string): string {
  const who = role.trim() ? `My role: ${role.trim().slice(0, 120)}\n\n` : "";
  return `${who}My notes from this year, between the markers:\n<<<NOTES\n${notes.trim()}\nNOTES>>>`;
}

// Models sometimes wrap JSON in a code fence or add a sentence. Take the outermost object.
export function parseReview(raw: string): Review | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const str = (v: unknown, max = 600) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const list = (v: unknown, n: number) => (Array.isArray(v) ? v.map((x) => str(x, 300)).filter(Boolean).slice(0, n) : []);
  const themes: Theme[] = (Array.isArray(d.themes) ? d.themes : []).slice(0, LIMITS.maxThemes).map((t) => {
    const o = (t ?? {}) as Record<string, unknown>;
    const wins: Win[] = (Array.isArray(o.wins) ? o.wins : []).slice(0, LIMITS.maxWinsPerTheme).map((w) => {
      const x = (w ?? {}) as Record<string, unknown>;
      return { claim: str(x.claim), impact: str(x.impact), receipts: list(x.receipts, 3) };
    });
    return { title: str(o.title, 80), wins };
  });
  return { headline: str(d.headline, 200), themes, growth: list(d.growth, 3), nextYear: list(d.nextYear, 3) };
}

// Compare on letters and digits only, so curly quotes, bullets, line breaks and case never cause a false miss.
export function normalise(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const MIN_RECEIPT_WORDS = 3;

export function isReceipt(quote: string, notesNormalised: string): boolean {
  const q = normalise(quote);
  if (q.split(" ").length < MIN_RECEIPT_WORDS) return false;
  return notesNormalised.includes(q);
}

// Keep only receipts found in the notes. Drop wins left with none, then themes left with no wins.
export function verifyReceipts(review: Review, notes: string): Checked {
  const hay = normalise(notes);
  let dropped = 0;
  let kept = 0;
  const themes = review.themes
    .map((t) => {
      const wins = t.wins
        .map((w) => ({ ...w, receipts: w.receipts.filter((r) => isReceipt(r, hay)) }))
        .filter((w) => {
          const ok = w.claim.length > 0 && w.receipts.length > 0;
          if (ok) kept++;
          else dropped++;
          return ok;
        });
      return { ...t, wins };
    })
    .filter((t) => t.wins.length > 0 && t.title.length > 0);
  return { ...review, themes, dropped, kept };
}

// Plain-text self-review the user can paste into any review form.
export function toMarkdown(r: Checked): string {
  const out: string[] = [`# ${r.headline || "My year"}`, ""];
  for (const t of r.themes) {
    out.push(`## ${t.title}`, "");
    for (const w of t.wins) {
      out.push(`- ${w.claim}${w.impact ? ` ${w.impact}` : ""}`);
      for (const q of w.receipts) out.push(`  - Receipt: "${q}"`);
    }
    out.push("");
  }
  if (r.growth.length) out.push("## What I got better at", "", ...r.growth.map((g) => `- ${g}`), "");
  if (r.nextYear.length) out.push("## Next year", "", ...r.nextYear.map((g) => `- ${g}`), "");
  return out.join("\n").trimEnd() + "\n";
}
