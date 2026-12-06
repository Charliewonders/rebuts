// Local API on :8787 with in-memory storage and the fake model. Vite proxies /api here.
// Run: npm run api
import { createServer } from "node:http";
import { handleReview, handleShare } from "../netlify/lib/handlers.ts";
import { memoryKV } from "../netlify/lib/store.ts";
import { fakeModelFetch } from "./fake-model.ts";

const kv = memoryKV();
const env = { ANTHROPIC_API_KEY: "local", ANTHROPIC_BASE_URL: "http://fake.local", RECEIPTS_DAILY_CAP: process.env.RECEIPTS_DAILY_CAP ?? "1000", RECEIPTS_TOTAL_CAP: process.env.RECEIPTS_TOTAL_CAP ?? "100000" };
const port = Number(process.env.PORT ?? 8787);

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const url = `http://${req.headers.host}${req.url}`;
  const headers = new Headers(Object.entries(req.headers).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])) as [string, string][]);
  const body = req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.concat(chunks);
  const request = new Request(url, { method: req.method, headers, body });
  const deps = { kv, env, // RECEIPTS_NO_VISITOR_LIMIT=1 (screenshot runs only) gives every request its own visitor.
  ip: process.env.RECEIPTS_NO_VISITOR_LIMIT === "1" ? crypto.randomUUID() : (req.socket.remoteAddress ?? "local"), fetchFn: fakeModelFetch };
  const path = new URL(url).pathname;
  const out = path === "/api/review" ? await handleReview(request, deps) : path.startsWith("/api/share") ? await handleShare(request, deps) : new Response("not found", { status: 404 });
  res.writeHead(out.status, Object.fromEntries(out.headers));
  res.end(Buffer.from(await out.arrayBuffer()));
}).listen(port, () => console.log(`Rebuts API on http://localhost:${port} (fake model, memory storage)`));
