import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Development runs on React for its tooling; the production build swaps in Preact (same API, about
// 4 KB instead of 60 KB), so phones start the app faster.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  resolve:
    command === "build"
      ? { alias: { react: "preact/compat", "react-dom/client": "preact/compat/client", "react-dom": "preact/compat", "react/jsx-runtime": "preact/jsx-runtime" } }
      : {},
  server: { proxy: { "/api": { target: "http://localhost:8787" } } },
  preview: { proxy: { "/api": { target: "http://localhost:8787" } } },
}));
