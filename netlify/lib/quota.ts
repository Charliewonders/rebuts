// Daily limits that protect the Netlify team's 300 free monthly credits.
// Blobs has no atomic increment, so two requests in the same instant can both pass. That can only
// overshoot by a handful of calls, which the low caps absorb.
import { sha256, type KV } from "./store.ts";

export const PER_VISITOR_PER_DAY = 5;
export const DEFAULT_DAILY_CAP = 120;

export const dayKey = (now: Date) => now.toISOString().slice(0, 10);

export function dailyCap(raw: string | undefined): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= 2000 ? n : DEFAULT_DAILY_CAP;
}

// The visitor key is a hash of IP and day: no raw IP is stored, and it cannot be linked across days.
export async function visitorKey(ip: string, now: Date): Promise<string> {
  return (await sha256(`${ip}|${dayKey(now)}|receipts`)).slice(0, 32);
}

export type QuotaResult = { ok: true; left: number } | { ok: false; reason: "visitor_limit" | "daily_limit" };

export async function takeQuota(kv: KV, ip: string, now: Date, cap: number): Promise<QuotaResult> {
  const day = dayKey(now);
  const vKey = `quota/${day}/v/${await visitorKey(ip, now)}`;
  const gKey = `quota/${day}/all`;
  const [mine, all] = await Promise.all([kv.get<number>(vKey), kv.get<number>(gKey)]);
  if ((all ?? 0) >= cap) return { ok: false, reason: "daily_limit" };
  if ((mine ?? 0) >= PER_VISITOR_PER_DAY) return { ok: false, reason: "visitor_limit" };
  await Promise.all([kv.set(vKey, (mine ?? 0) + 1), kv.set(gKey, (all ?? 0) + 1)]);
  return { ok: true, left: PER_VISITOR_PER_DAY - (mine ?? 0) - 1 };
}

// A failed model call should not cost the visitor one of their five tries.
export async function refundQuota(kv: KV, ip: string, now: Date): Promise<void> {
  const day = dayKey(now);
  const vKey = `quota/${day}/v/${await visitorKey(ip, now)}`;
  const gKey = `quota/${day}/all`;
  const [mine, all] = await Promise.all([kv.get<number>(vKey), kv.get<number>(gKey)]);
  await Promise.all([kv.set(vKey, Math.max(0, (mine ?? 1) - 1)), kv.set(gKey, Math.max(0, (all ?? 1) - 1))]);
}
