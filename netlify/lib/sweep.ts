// Once a day, on the first review of the day, delete what we promised not to keep:
// visitor counts from past days, held reviews older than 30 minutes, and expired share links.
import { dayKey } from "./quota.ts";
import type { KV } from "./store.ts";

export async function dailySweep(kv: KV, now: number): Promise<number> {
  const today = dayKey(new Date(now));
  const mark = `sweep/${today}`;
  if (await kv.get<boolean>(mark)) return 0;
  await kv.set(mark, true);
  let removed = 0;
  const del = async (k: string) => { await kv.delete(k); removed++; };
  for (const k of await kv.list("quota/")) if (k.split("/")[1] < today) await del(k);
  for (const k of await kv.list("sweep/")) if (k !== mark) await del(k);
  for (const k of await kv.list("held/")) { const h = await kv.get<{ until: number }>(k); if (!h || h.until < now) await del(k); }
  for (const k of await kv.list("share/")) { const s = await kv.get<{ until: number }>(k); if (!s || s.until < now) await del(k); }
  return removed;
}
