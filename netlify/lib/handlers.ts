// HTTP handlers, free of Netlify specifics so tests and the local dev server can call them directly.
import { checkInput } from "./receipts.ts";
import { writeReview, type GatewayEnv } from "./gateway.ts";
import { dailyCap, refundQuota, takeQuota, totalCap } from "./quota.ts";
import { deleteShare, hold, readShare, share } from "./shares.ts";
import type { KV } from "./store.ts";
import { dailySweep } from "./sweep.ts";
import { API_CSP, securityHeaders } from "./security.ts";

export type Deps = {
  kv: KV;
  env: GatewayEnv & { RECEIPTS_DAILY_CAP?: string; RECEIPTS_TOTAL_CAP?: string };
  ip: string;
  now?: () => number;
  fetchFn?: typeof fetch;
};

export const MAX_BODY_BYTES = 64 * 1024;

const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { ...securityHeaders(API_CSP), "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });
const fail = (error: string, status: number) => json({ error }, status);

// Browsers send Origin on cross-site POST and DELETE. Refuse other sites; allow tools with no Origin.
function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === new URL(req.url).host; } catch { return false; }
}

async function readJson(req: Request): Promise<Record<string, unknown> | "too_large" | "bad_json"> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BODY_BYTES) return "too_large";
  const text = await req.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return "too_large";
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : "bad_json";
  } catch { return "bad_json"; }
}

export async function handleReview(req: Request, d: Deps): Promise<Response> {
  if (req.method !== "POST") return fail("method", 405);
  if (!sameOrigin(req)) return fail("origin", 403);
  const body = await readJson(req);
  if (body === "too_large") return fail("too_long", 413);
  if (body === "bad_json") return fail("bad_request", 400);
  const notes = typeof body.notes === "string" ? body.notes : "";
  const role = typeof body.role === "string" ? body.role : "";
  const problem = checkInput(notes);
  if (problem) return fail(problem, 400);
  const now = d.now?.() ?? Date.now();
  await dailySweep(d.kv, now).catch(() => 0);
  const q = await takeQuota(d.kv, d.ip, new Date(now), dailyCap(d.env.RECEIPTS_DAILY_CAP), totalCap(d.env.RECEIPTS_TOTAL_CAP));
  if (!q.ok) return fail(q.reason, 429);
  const r = await writeReview(notes, role, d.env, d.fetchFn);
  if (!r.ok) {
    if (r.error !== "nothing_verified") await refundQuota(d.kv, d.ip, new Date(now));
    return fail(r.error, r.error === "nothing_verified" ? 422 : 502);
  }
  const heldId = await hold(d.kv, r.review, now);
  return json({ review: r.review, heldId, left: q.left });
}

export async function handleShare(req: Request, d: Deps): Promise<Response> {
  const now = d.now?.() ?? Date.now();
  const id = new URL(req.url).pathname.match(/^\/api\/share\/([^/]+)$/)?.[1];
  if (req.method === "GET") {
    if (!id) return fail("not_found", 404);
    const s = await readShare(d.kv, id, now);
    return s ? json(s, 200) : fail("not_found", 404);
  }
  if (!sameOrigin(req)) return fail("origin", 403);
  const body = await readJson(req);
  if (typeof body === "string") return fail("bad_request", 400);
  if (req.method === "DELETE") {
    if (!id) return fail("not_found", 404);
    return (await deleteShare(d.kv, id, String(body.deleteKey ?? ""))) ? json({ deleted: true }) : fail("not_found", 404);
  }
  if (req.method !== "POST" || id) return fail("method", 405);
  const made = await share(d.kv, String(body.heldId ?? ""), body.withReceipts === true, now);
  return made ? json(made, 201) : fail("expired", 410);
}
