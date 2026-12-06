// Link previews for shared reviews. Chat apps read <meta> tags without running JavaScript, so the
// /r/:id function puts the review's headline into the page before sending it.
import type { PublicShare } from "./shares.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function shareMeta(share: PublicShare): { title: string; description: string } {
  const r = share.review;
  const themes = r.themes.map((t) => t.title).slice(0, 3).join(", ");
  const title = `${(r.headline || "My year").slice(0, 110)} | Receipts`;
  const description = `${r.kept} ${r.kept === 1 ? "claim" : "claims"}, each backed by the author's own notes.${themes ? ` ${themes}.` : ""}`.slice(0, 200);
  return { title, description };
}

/** Replaces the page's title and description tags; keeps everything else. Robots are kept out of shares. */
export function withMeta(html: string, m: { title: string; description: string }, url: string): string {
  const t = esc(m.title), d = esc(m.description), u = esc(url);
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${d}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${t}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${d}$2`)
    .replace("</head>", `  <meta property="og:url" content="${u}" />\n    <meta name="robots" content="noindex" />\n  </head>`);
}
