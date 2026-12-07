import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { writeFileSync } from "node:fs";
import { headersFile, PAGE_CSP, securityHeaders } from "./netlify/lib/security.ts";

// Writes dist/_headers from netlify/lib/security.ts, so the live site and the local preview match.
// Preloads the two upright fonts the first screen uses, so text does not jump when they arrive.
const preloadFonts = {
  name: "preload-fonts",
  apply: "build" as const,
  transformIndexHtml: { order: "post" as const, handler(_html: string, ctx: { bundle?: Record<string, unknown> }) {
    const files = Object.keys(ctx.bundle ?? {}).filter((f) => /(big-shoulders-display|figtree)-latin-wght-normal.*\.woff2$/.test(f));
    return files.map((f) => ({ tag: "link", attrs: { rel: "preload", href: `/${f}`, as: "font", type: "font/woff2", crossorigin: "" }, injectTo: "head" as const }));
  } },
};
const headers = { name: "security-headers", apply: "build" as const, closeBundle() { writeFileSync("dist/_headers", headersFile()); } };

// Development runs on React for its tooling; the production build swaps in Preact (same API, about
// 4 KB instead of 60 KB), so phones start the app faster.
export default defineConfig(({ command }) => ({
  plugins: [react(), preloadFonts, headers],
  resolve:
    command === "build"
      ? { alias: { react: "preact/compat", "react-dom/client": "preact/compat/client", "react-dom": "preact/compat", "react/jsx-runtime": "preact/jsx-runtime" } }
      : {},
  server: { proxy: { "/api": { target: "http://localhost:8787" } } },
  preview: { headers: securityHeaders(PAGE_CSP), proxy: { "/api": { target: "http://localhost:8787" } } },
}));
