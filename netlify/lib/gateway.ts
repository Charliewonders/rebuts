// Calls Claude through Netlify AI Gateway. On Netlify, the gateway sets ANTHROPIC_API_KEY and
// ANTHROPIC_BASE_URL for functions, so no key lives in this repo or in site settings.
import { LIMITS, MODEL, parseReview, systemPrompt, userPrompt, verifyReceipts, type Checked } from "./receipts.ts";

export type GatewayEnv = { ANTHROPIC_API_KEY?: string; ANTHROPIC_BASE_URL?: string };
export type ReviewResult = { ok: true; review: Checked } | { ok: false; error: "no_gateway" | "upstream" | "unreadable" | "nothing_verified" };

export async function writeReview(notes: string, role: string, env: GatewayEnv, fetchFn: typeof fetch = fetch): Promise<ReviewResult> {
  if (!env.ANTHROPIC_API_KEY || !env.ANTHROPIC_BASE_URL) return { ok: false, error: "no_gateway" };
  const res = await fetchFn(`${env.ANTHROPIC_BASE_URL.replace(/\/$/, "")}/v1/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: LIMITS.maxOutputTokens,
      system: systemPrompt(),
      messages: [{ role: "user", content: userPrompt(notes, role) }],
    }),
  }).catch(() => null);
  if (!res || !res.ok) return { ok: false, error: "upstream" };
  const body = (await res.json().catch(() => null)) as { content?: { type: string; text?: string }[] } | null;
  const text = body?.content?.filter((c) => c.type === "text").map((c) => c.text ?? "").join("") ?? "";
  const parsed = parseReview(text);
  if (!parsed) return { ok: false, error: "unreadable" };
  const review = verifyReceipts(parsed, notes);
  if (review.kept === 0) return { ok: false, error: "nothing_verified" };
  return { ok: true, review };
}
