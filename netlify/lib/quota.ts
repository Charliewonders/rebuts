// Limits that protect the Netlify team's 300 free monthly credits, which every site on the team shares:
// if they run out, Netlify pauses all of them. Three layers: per visitor per day, whole site per day, and a
// lifetime budget for the site (kept outside quota/ so the daily sweep never resets it).
// Blobs has no atomic increment, so two requests in the same instant can both pass. That can only
// overshoot by a handful of calls, which the low caps absorb.
import { sha256, type KV } from "./store.ts";

export const PER_VISITOR_PER_DAY = 5;
export const DEFAULT_DAILY_CAP = 20;
export const DEFAULT_TOTAL_CAP = 150;
const BUDGET_KEY = "budget/used";

export const dayKey = (now: Date) => now.toISOString().slice(0, 10);

const asCap = (raw: string | undefined, max: number, fallback: number) => {
  const n = raw === undefined || raw === "" ? NaN : Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : fallback;
};
/** Reviews the whole site may write per day. Set RECEIPTS_DAILY_CAP=0 to switch AI off at once. */
export const dailyCap = (raw: string | undefined) => asCap(raw, 2000, DEFAULT_DAILY_CAP);
/** Reviews the site may write in its whole life, so its credit use has a hard ceiling. */
export const totalCap = (raw: string | undefined) => asCap(raw, 100000, DEFAULT_TOTAL_CAP);

// The visitor key is a hash of IP and day: no raw IP is stored, and it cannot be linked across days.
export async function visitorKey(ip: string, now: Date): Promise<string> {
  return (await sha256(`${ip}|${dayKey(now)}|receipts`)).slice(0, 32);
}

export type QuotaResult = { ok: true; left: number } | { ok: false; reason: "visitor_limit" | "daily_limit" | "budget_spent" };

export async function takeQuota(kv: KV, ip: string, now: Date, cap: number, total = DEFAULT_TOTAL_CAP): Promise<QuotaResult> {
  const day = dayKey(now);
  const vKey = `quota/${day}/v/${await visitorKey(ip, now)}`;
  const gKey = `quota/${day}/all`;
  const [mine, all, used] = await Promise.all([kv.get<number>(vKey), kv.get<number>(gKey), kv.get<number>(BUDGET_KEY)]);
  if ((used ?? 0) >= total) return { ok: false, reason: "budget_spent" };
  if ((all ?? 0) >= cap) return { ok: false, reason: "daily_limit" };
  if ((mine ?? 0) >= PER_VISITOR_PER_DAY) return { ok: false, reason: "visitor_limit" };
  await Promise.all([kv.set(vKey, (mine ?? 0) + 1), kv.set(gKey, (all ?? 0) + 1), kv.set(BUDGET_KEY, (used ?? 0) + 1)]);
  return { ok: true, left: PER_VISITOR_PER_DAY - (mine ?? 0) - 1 };
}

// A failed model call should not cost the visitor one of their five tries.
export async function refundQuota(kv: KV, ip: string, now: Date): Promise<void> {
  const day = dayKey(now);
  const vKey = `quota/${day}/v/${await visitorKey(ip, now)}`;
  const gKey = `quota/${day}/all`;
  const [mine, all, used] = await Promise.all([kv.get<number>(vKey), kv.get<number>(gKey), kv.get<number>(BUDGET_KEY)]);
  await Promise.all([kv.set(vKey, Math.max(0, (mine ?? 1) - 1)), kv.set(gKey, Math.max(0, (all ?? 1) - 1)), kv.set(BUDGET_KEY, Math.max(0, (used ?? 1) - 1))]);
}
