import type { ReactNode } from "react";

export const Icon = ({ d, size = 18, className }: { d: string; size?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d={d} />
  </svg>
);

export const I = {
  ok: "M20 6 9 17l-5-5",
  alert: "M12 8v5m0 3.5v.5M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  info: "M12 16v-5m0-3v.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  spin: "M21 12a9 9 0 1 1-6.2-8.6",
  quote: "M9 14 4 9l5-5M4 9h11a5 5 0 0 1 5 5v6",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  down: "M12 4v12m-5-5 5 5 5-5M5 20h14",
  edit: "M4 20h4L19 9l-4-4L4 16v4Z",
  link: "M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  story: "M4 5h7v14H4zM13 5h7v6h-7zM13 13h7v6h-7z",
  close: "M6 6l12 12M18 6 6 18",
  prev: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  image: "M4 5h16v14H4zM4 15l5-5 5 5 2-2 4 4M15 9h.01",
};

export function Status({ tone, icon, children, live }: { tone: "ok" | "error" | "info"; icon: string; children: ReactNode; live?: boolean }) {
  return (
    <p className={`status status-${tone}`} role={live ? (tone === "error" ? "alert" : "status") : undefined}>
      <Icon d={icon} className={icon === I.spin ? "spin" : undefined} />
      <span>{children}</span>
    </p>
  );
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const receiptTotal = (themes: { wins: { receipts: string[] }[] }[]) => themes.reduce((n, t) => n + t.wins.reduce((k, w) => k + w.receipts.length, 0), 0);
export const shortDate = (ms: number) => new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
