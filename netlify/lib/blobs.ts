// Netlify Blobs behind the KV interface. Strong consistency so a share is readable right after it is made.
import { getStore } from "@netlify/blobs";
import type { KV } from "./store.ts";

export function blobsKV(): KV {
  const store = getStore({ name: "receipts", consistency: "strong" });
  return {
    async get<T>(key: string) { return ((await store.get(key, { type: "json" })) as T | null) ?? null; },
    async set(key, value) { await store.setJSON(key, value); },
    async delete(key) { await store.delete(key); },
    async list(prefix) { return (await store.list({ prefix })).blobs.map((b) => b.key); },
  };
}

// AI Gateway sets these for functions on Netlify. The cap is a normal (non-secret) site setting.
export const gatewayEnv = () => ({
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
  ANTHROPIC_BASE_URL: process.env.ANTHROPIC_BASE_URL,
  RECEIPTS_DAILY_CAP: process.env.RECEIPTS_DAILY_CAP,
  RECEIPTS_TOTAL_CAP: process.env.RECEIPTS_TOTAL_CAP,
});
