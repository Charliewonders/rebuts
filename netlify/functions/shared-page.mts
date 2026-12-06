// Serves /r/:id: the app's page with the shared review's headline in its link-preview tags.
import type { Config, Context } from "@netlify/functions";
import { blobsKV } from "../lib/blobs.ts";
import { readShare } from "../lib/shares.ts";
import { shareMeta, withMeta } from "../lib/meta.ts";

export default async (req: Request, context: Context) => {
  const page = await fetch(new URL("/index.html", req.url));
  const html = await page.text();
  const share = await readShare(blobsKV(), context.params.id ?? "", Date.now());
  const body = share ? withMeta(html, shareMeta(share), req.url) : html.replace("</head>", '  <meta name="robots" content="noindex" />\n  </head>');
  return new Response(body, { status: share ? 200 : 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60" } });
};

export const config: Config = { path: "/r/:id" };
