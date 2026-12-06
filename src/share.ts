// Share links. The delete key never leaves this browser except to delete the link.
const KEY = (id: string) => `receipts:delete:${id}`;

export type Made = { id: string; url: string; until: number };

export async function createShare(heldId: string, withReceipts: boolean): Promise<Made | { error: string }> {
  try {
    const res = await fetch("/api/share", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ heldId, withReceipts }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.error ?? "network" };
    try { localStorage.setItem(KEY(data.id), data.deleteKey); } catch {}
    return { id: data.id, url: `${location.origin}/r/${data.id}`, until: Date.now() + 30 * 24 * 3600 * 1000 };
  } catch {
    return { error: "network" };
  }
}

export const canDelete = (id: string) => { try { return !!localStorage.getItem(KEY(id)); } catch { return false; } };

export async function removeShare(id: string): Promise<boolean> {
  let deleteKey = "";
  try { deleteKey = localStorage.getItem(KEY(id)) ?? ""; } catch {}
  if (!deleteKey) return false;
  try {
    const res = await fetch(`/api/share/${id}`, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ deleteKey }) });
    if (res.ok || res.status === 404) { try { localStorage.removeItem(KEY(id)); } catch {} }
    return res.ok;
  } catch {
    return false;
  }
}
