// Calls Claude through Netlify AI Gateway. On Netlify, the gateway sets ANTHROPIC_API_KEY and
// ANTHROPIC_BASE_URL for functions, so no key lives in this repo or in site settings.
import { LIMITS, MODEL, REVIEW_SCHEMA, parseReview, systemPrompt, userPrompt, verifyReceipts, type Checked } from "./receipts.ts";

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
      // Low effort: this is careful extraction, not deep reasoning, so less thinking is faster and cheaper.
      // The format makes the API return JSON that always parses and matches the schema.
      output_config: { effort: "low", format: { type: "json_schema", schema: REVIEW_SCHEMA } },
      system: systemPrompt(),
      messages: [{ role: "user", content: userPrompt(notes, role) }],
    }),
  }).catch(() => null);
  if (!res || !res.ok) {
    // Status and error type only: never log the notes or the model's text.
    const err = res ? ((await res.json().catch(() => null)) as { error?: { type?: string } } | null)?.error?.type : "network";
    console.log(`gateway: upstream ${res?.status ?? "no response"} ${err ?? ""}`);
    return { ok: false, error: "upstream" };
  }
  const body = (await res.json().catch(() => null)) as {
    content?: { type: string; text?: string }[];
    stop_reason?: string;
    usage?: { input_tokens?: number; output_tokens?: number };
  } | null;
  console.log(`gateway: stop=${body?.stop_reason} in=${body?.usage?.input_tokens} out=${body?.usage?.output_tokens}`);
  // A cut-off or declined answer is never trusted, even if part of it would parse.
  if (body?.stop_reason === "max_tokens" || body?.stop_reason === "refusal") return { ok: false, error: "unreadable" };
  const text = body?.content?.filter((c) => c.type === "text").map((c) => c.text ?? "").join("") ?? "";
  const parsed = parseReview(text);
  if (!parsed) return { ok: false, error: "unreadable" };
  const review = verifyReceipts(parsed, notes);
  if (review.kept === 0) return { ok: false, error: "nothing_verified" };
  return { ok: true, review };
}
