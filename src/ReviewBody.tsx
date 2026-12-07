// The themes, wins and receipts of a review. Used on your own review (receipts jump to your notes)
// and on a shared review (receipts are plain marked quotes).
import type { Checked } from "../netlify/lib/receipts.ts";
import { I, Icon } from "./ui.tsx";

export const winId = (t: number, w: number) => `win-${t}-${w}`;
export const markId = (m: { theme: number; win: number; receipt: number }) => `mark-${m.theme}-${m.win}-${m.receipt}`;

export function ReviewBody({ review, active, onReceipt, level = 3 }: { review: Checked; active?: string | null; onReceipt?: (id: string) => void; level?: 2 | 3 }) {
  // Headings follow the page: under an h2 on your own review, under the h1 on a shared one.
  const H = `h${level}` as "h2" | "h3";
  return (
    <>
      {review.themes.map((t, ti) => (
        <section className="theme" key={ti} aria-labelledby={`theme-${ti}`}>
          <H className="kicker theme-title" id={`theme-${ti}`}>
            <span className={`swatch m${ti % 6}`} aria-hidden="true" />
            {t.title}
          </H>
          <ul className="wins">
            {t.wins.map((w, wi) => (
              <li className={`win${active === winId(ti, wi) ? " is-active" : ""}`} id={winId(ti, wi)} key={wi} tabIndex={-1}>
                <p className="claim">{w.claim}</p>
                {w.receipts.length > 0 && (
                  <p className="line-count"><span aria-hidden="true">&times;{w.receipts.length}</span><span className="sr-only">{w.receipts.length === 1 ? "1 quote" : `${w.receipts.length} quotes`}</span></p>
                )}
                {w.impact && <p className="muted">{w.impact}</p>}
                {w.receipts.length > 0 && (
                  <ul className="receipts" aria-label="Receipts">
                    {w.receipts.map((r, ri) => {
                      const id = markId({ theme: ti, win: wi, receipt: ri });
                      return (
                        <li key={ri}>
                          {onReceipt ? (
                            <button className="receipt" type="button" onClick={() => onReceipt(id)} aria-label={`Show this quote in your notes: ${r}`}>
                              <Icon d={I.quote} size={16} />
                              <span className={`receipt-text m${ti % 6}`}>{r}</span>
                            </button>
                          ) : (
                            <p className="receipt receipt-static">
                              <span className="sr-only">Quote from their notes: </span>
                              <span className={`receipt-text m${ti % 6}`}>{r}</span>
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {(review.growth.length > 0 || review.nextYear.length > 0) && (
        <div className="lists">
          {review.growth.length > 0 && (
            <section aria-labelledby="growth">
              <H className="kicker" id="growth">What I got better at</H>
              <ul className="plain-list">{review.growth.map((g, i) => <li key={i}>{g}</li>)}</ul>
            </section>
          )}
          {review.nextYear.length > 0 && (
            <section aria-labelledby="next">
              <H className="kicker" id="next">Next year</H>
              <ul className="plain-list">{review.nextYear.map((g, i) => <li key={i}>{g}</li>)}</ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
