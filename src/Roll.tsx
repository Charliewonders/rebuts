// The till roll: the brand mark, the CHECKED stamp, the totals and the month strip.
import { useState } from "react";
import type { Checked } from "../netlify/lib/receipts.ts";
import type { YearShape } from "./months.ts";
import { plural } from "./ui.tsx";

/** A receipt slip with a torn bottom edge and two printed lines. */
export const ReceiptMark = ({ size = 26 }: { size?: number }) => (
  <svg className="brand-mark" width={size} height={size * 1.15} viewBox="0 0 26 30" aria-hidden="true">
    <path d="M2.5 2.5h21v23.5l-2.6-2.4-2.6 2.4-2.6-2.4-2.6 2.4-2.6-2.4-2.6 2.4-2.6-2.4-2.6 2.4z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
    <path d="M7.5 9.5h11M7.5 14.5h7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

/** The stamp every printed review ends with. Words carry the meaning; the stamp is decoration. */
export const Stamp = ({ className = "stamp" }: { className?: string }) => (
  <svg className={className} width="132" height="56" viewBox="0 0 132 56" aria-hidden="true">
    <rect x="2" y="2" width="128" height="52" rx="8" fill="none" stroke="currentColor" strokeWidth="3" />
    <rect x="8" y="8" width="116" height="40" rx="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <text x="66" y="37" textAnchor="middle" fontFamily="Big Shoulders Display Variable, Arial Narrow, sans-serif" fontWeight="700" fontSize="26" letterSpacing="3" fill="currentColor">CHECKED</text>
  </svg>
);

/** A till-roll barcode drawn from the review's own words, so no two receipts print the same code. */
export function Barcode({ seed }: { seed: string }) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (let i = 0; i < 46; i++) {
    h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0;
    const w = 1 + (h % 3), gap = 1 + ((h >>> 4) % 2);
    if (i % 2 === 0) bars.push({ x, w });
    x += w + gap;
  }
  return (
    <svg className="barcode" viewBox={`0 0 ${x} 28`} preserveAspectRatio="none" aria-hidden="true">
      {bars.map((b, i) => <rect key={i} x={b.x} y="0" width={b.w} height="28" fill="currentColor" />)}
    </svg>
  );
}

/** Claims, receipts and the number that matters: made up, zero. */
export function Totals({ claims, receipts, seed }: { claims: number; receipts?: number; seed?: string }) {
  return (
    <div className="totals">
      <p className="total"><span>Claims</span><span>{claims}</span></p>
      {receipts !== undefined && <p className="total"><span>Receipts</span><span>{receipts}</span></p>}
      <p className="total"><span>Made up</span><span className="total-zero">0</span></p>
      <Stamp />
      {seed && <Barcode seed={seed} />}
    </div>
  );
}

/** "Your year, to scale": twelve months, a block for every receipt. Pick a month to see its claims. */
export function MonthStrip({ shape, review, onJump }: { shape: YearShape; review: Checked; onJump: (theme: number, win: number) => void }) {
  const [on, setOn] = useState(shape.busiest);
  const month = shape.months[on];
  return (
    <section className="strip" aria-labelledby="strip-title">
      <div className="strip-head">
        <h3 className="kicker" id="strip-title">Your year, to scale</h3>
        <p className="hint">One block per quote. Pick a month.</p>
      </div>
      <div className="months">
        {shape.months.map((m, i) => (
          <button
            key={m.name}
            type="button"
            className={`month${m.receipts ? " has" : ""}`}
            aria-pressed={i === on}
            aria-label={`${m.name}: ${m.receipts ? plural(m.receipts, "receipt", "receipts") : "no receipts"}`}
            onClick={() => setOn(i)}
          >
            <span className="month-stack" aria-hidden="true">{Array.from({ length: Math.min(m.receipts, 6) }, (_, k) => <span className="blk" key={k} />)}</span>
            <span className="month-lab" aria-hidden="true">{m.short}</span>
          </button>
        ))}
      </div>
      <div className="month-pick" aria-live="polite">
        <p className="strong">{month.name}{month.receipts ? `: ${plural(month.receipts, "receipt", "receipts")}` : ""}</p>
        {month.wins.length ? (
          <ul>
            {month.wins.map((w) => (
              <li key={`${w.theme}-${w.win}`}>
                <button className="link" type="button" onClick={() => onJump(w.theme, w.win)}>{review.themes[w.theme].wins[w.win].claim}</button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">Nothing quoted from this month. Quiet months count too.</p>
        )}
      </div>
      {shape.undated > 0 && <p className="hint">{plural(shape.undated, "receipt comes", "receipts come")} from before the first month your notes name.</p>}
    </section>
  );
}
