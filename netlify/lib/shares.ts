// Sharing is opt-in. A fresh review is held for 30 minutes under a random id, so the author can choose
// to share it. Only a held review can be shared, so nobody can publish a made-up review with fake receipts.
// Notes are never stored. Receipts are left out of a share unless the author ticks "include quotes".
import { randomId, sha256, type KV } from "./store.ts";
import type { Checked } from "./receipts.ts";

export const HOLD_MS = 30 * 60 * 1000;
export const SHARE_MS = 30 * 24 * 60 * 60 * 1000;

type Held = { review: Checked; until: number };
export type Shared = { review: Checked; withReceipts: boolean; created: number; until: number; deleteHash: string };
export type PublicShare = { review: Checked; withReceipts: boolean; created: number; until: number };

const ID = /^[A-Za-z0-9_-]{16,32}$/;

export async function hold(kv: KV, review: Checked, now: number): Promise<string> {
  const id = randomId();
  await kv.set(`held/${id}`, { review, until: now + HOLD_MS } satisfies Held);
  return id;
}

export async function share(kv: KV, heldId: string, withReceipts: boolean, now: number): Promise<{ id: string; deleteKey: string } | null> {
  if (!ID.test(heldId)) return null;
  const held = await kv.get<Held>(`held/${heldId}`);
  if (!held) return null;
  await kv.delete(`held/${heldId}`);
  if (held.until < now) return null;
  const review = withReceipts ? held.review : { ...held.review, themes: held.review.themes.map((t) => ({ ...t, wins: t.wins.map((w) => ({ ...w, receipts: [] })) })) };
  const id = randomId(12);
  const deleteKey = randomId();
  await kv.set(`share/${id}`, { review, withReceipts, created: now, until: now + SHARE_MS, deleteHash: await sha256(deleteKey) } satisfies Shared);
  return { id, deleteKey };
}

export async function readShare(kv: KV, id: string, now: number): Promise<PublicShare | null> {
  if (!ID.test(id)) return null;
  const s = await kv.get<Shared>(`share/${id}`);
  if (!s) return null;
  if (s.until < now) { await kv.delete(`share/${id}`); return null; }
  return { review: s.review, withReceipts: s.withReceipts, created: s.created, until: s.until };
}

export async function deleteShare(kv: KV, id: string, deleteKey: string): Promise<boolean> {
  if (!ID.test(id) || typeof deleteKey !== "string") return false;
  const s = await kv.get<Shared>(`share/${id}`);
  if (!s || s.deleteHash !== (await sha256(deleteKey))) return false;
  await kv.delete(`share/${id}`);
  return true;
}
