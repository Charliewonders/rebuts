import { useEffect, useMemo, useRef, useState } from "react";
import { LIMITS, toMarkdown, verifyReceipts, type Checked } from "../netlify/lib/receipts.ts";
import { marksFor, segments, type Mark } from "./highlight.ts";
import { SAMPLE_NOTES, SAMPLE_REVIEW, SAMPLE_ROLE } from "./sample.ts";

type Phase =
  | { kind: "compose" }
  | { kind: "working" }
  | { kind: "done"; review: Checked; notes: string; sample: boolean; left?: number }
  | { kind: "error"; code: string };

const ERRORS: Record<string, string> = {
  too_short: `Add a bit more. Your notes need at least ${LIMITS.minChars} characters so there is something to quote.`,
  too_long: `That is more than ${LIMITS.maxChars.toLocaleString("en")} characters. Paste your strongest months first.`,
  visitor_limit: "You have written 5 reviews today, the daily limit. Try the sample year, or come back tomorrow.",
  daily_limit: "Receipts has reached today's limit for everyone. Try the sample year, or come back tomorrow.",
  nothing_verified: "None of the claims could be matched to words in your notes, so nothing was kept. Add more detail, like what you did and what changed, then try again.",
  upstream: "The writing service did not answer. Your notes are still here. Try again in a minute.",
  unreadable: "The answer came back garbled. Your notes are still here. Try again.",
  no_gateway: "The writing service is not set up on this copy of the site. Try the sample year instead.",
  network: "Could not reach Receipts. Check your connection, then try again.",
};

const Icon = ({ d, size = 18, className }: { d: string; size?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d={d} />
  </svg>
);
const I = {
  ok: "M20 6 9 17l-5-5",
  alert: "M12 8v5m0 3.5v.5M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  info: "M12 16v-5m0-3v.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  spin: "M21 12a9 9 0 1 1-6.2-8.6",
  quote: "M9 14 4 9l5-5M4 9h11a5 5 0 0 1 5 5v6",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  down: "M12 4v12m-5-5 5 5 5-5M5 20h14",
  edit: "M4 20h4L19 9l-4-4L4 16v4Z",
};

function Status({ tone, icon, children, live }: { tone: "ok" | "error" | "info"; icon: string; children: React.ReactNode; live?: boolean }) {
  return (
    <p className={`status status-${tone}`} role={live ? (tone === "error" ? "alert" : "status") : undefined}>
      <Icon d={icon} className={icon === I.spin ? "spin" : undefined} />
      <span>{children}</span>
    </p>
  );
}

export function App() {
  const [notes, setNotes] = useState("");
  const [role, setRole] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "compose" });
  const [active, setActive] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const reviewHead = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const count = notes.trim().length;
  const tooLong = count > LIMITS.maxChars;

  useEffect(() => {
    if (phase.kind === "done") reviewHead.current?.focus();
    if (phase.kind === "error") errorRef.current?.focus();
  }, [phase.kind]);

  async function write() {
    if (count < LIMITS.minChars) return setPhase({ kind: "error", code: "too_short" });
    if (tooLong) return setPhase({ kind: "error", code: "too_long" });
    setPhase({ kind: "working" });
    try {
      const res = await fetch("/api/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ notes, role }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setPhase({ kind: "error", code: data.error ?? "upstream" });
      setPhase({ kind: "done", review: data.review, notes, sample: false, left: data.left });
    } catch {
      setPhase({ kind: "error", code: "network" });
    }
  }

  function sample() {
    setNotes(SAMPLE_NOTES);
    setRole(SAMPLE_ROLE);
    setPhase({ kind: "done", review: verifyReceipts(SAMPLE_REVIEW, SAMPLE_NOTES), notes: SAMPLE_NOTES, sample: true });
  }

  const done = phase.kind === "done" ? phase : null;
  const marks = useMemo(() => (done ? marksFor(done.notes, done.review.themes) : []), [done]);
  const markId = (m: Pick<Mark, "theme" | "win" | "receipt">) => `mark-${m.theme}-${m.win}-${m.receipt}`;
  const winId = (t: number, w: number) => `win-${t}-${w}`;

  function jumpTo(id: string, key: string) {
    setActive(key);
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    el.focus({ preventScroll: true });
  }

  async function copy() {
    if (!done) return;
    await navigator.clipboard.writeText(toMarkdown(done.review));
    setCopied(true);
    setTimeout(() => setCopied(false), 4000);
  }

  function download() {
    if (!done) return;
    const url = URL.createObjectURL(new Blob([toMarkdown(done.review)], { type: "text/markdown;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "my-year-self-review.md" });
    a.click();
    URL.revokeObjectURL(url);
  }

  const receiptCount = done ? done.review.themes.reduce((n, t) => n + t.wins.reduce((k, w) => k + w.receipts.length, 0), 0) : 0;

  return (
    <>
      <a className="skip" href="#work">Skip to your notes</a>
      <header className="wrap top">
        <a className="brand" href="/" aria-label="Receipts, home">
          <span className="brand-mark" aria-hidden="true" />
          Receipts
        </a>
        <nav className="top-links" aria-label="Site">
          <a className="link" href="#how">How it works</a>
        </nav>
      </header>

      <main>
        <section className="wrap hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title" className="t-display">Your year, with receipts.</h1>
            <p className="t-lead">Paste your notes from this year. Get a self-review where every claim quotes your own words, so nothing is made up.</p>
            <div className="actions">
              <a className="btn btn-primary" href="#work">Start with my notes</a>
              <button className="btn btn-secondary" type="button" onClick={() => { sample(); document.getElementById("work")?.scrollIntoView(); }}>Try a sample year</button>
            </div>
          </div>
          <figure className="specimen" aria-label="Example: a line from your notes becomes a claim with a receipt">
            <p className="specimen-notes">
              March: new booking flow shipped. <span className="sweep">Drop-off on the dates screen went from 33% to 12%</span> in the first month.
            </p>
            <div className="specimen-claim">
              <p>I redesigned the booking dates screen.</p>
              <Status tone="ok" icon={I.ok}>Receipt found in your notes</Status>
            </div>
          </figure>
        </section>

        <section className="band" id="work" aria-label="Your notes and your review" tabIndex={-1}>
          <div className={`wrap work${done ? " has-review" : ""}`}>
            <div className="sheet sheet-notes">
              <div className="sheet-head">
                <h2 className="t-title">Your notes</h2>
                {done && (
                  <button className="link" type="button" onClick={() => setPhase({ kind: "compose" })}>
                    <Icon d={I.edit} size={16} />&nbsp;Edit notes
                  </button>
                )}
              </div>

              {done ? (
                <>
                  <p className="hint">Highlights show every quote your review uses. Select one to see its claim.</p>
                  <div className="notes-read" aria-label="Your notes with the quoted parts highlighted">
                    {segments(done.notes, marks).map((s, i) =>
                      s.mark ? (
                        <mark
                          key={i}
                          id={markId(s.mark)}
                          tabIndex={0}
                          role="button"
                          aria-label={`Quote used in: ${done.review.themes[s.mark.theme].wins[s.mark.win].claim}`}
                          className={`m${s.mark.theme % 6}${active === markId(s.mark) ? " is-active" : ""}`}
                          onClick={() => jumpTo(winId(s.mark!.theme, s.mark!.win), winId(s.mark!.theme, s.mark!.win))}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); jumpTo(winId(s.mark!.theme, s.mark!.win), winId(s.mark!.theme, s.mark!.win)); } }}
                        >
                          {s.text}
                        </mark>
                      ) : (
                        <span key={i}>{s.text}</span>
                      ),
                    )}
                  </div>
                </>
              ) : (
                <form className="review-form" onSubmit={(e) => { e.preventDefault(); write(); }} style={{ display: "grid", gap: "var(--s5)" }}>
                  <div className="field">
                    <label className="label" htmlFor="role">Your role <span className="optional">(optional)</span></label>
                    <input id="role" className="input" value={role} maxLength={120} onChange={(e) => setRole(e.target.value)} placeholder="For example: nurse, sales lead, backend developer" autoComplete="organization-title" />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="notes">What happened at work this year</label>
                    <p className="hint" id="notes-hint">Paste anything: done lists, standup notes, emails to your manager, calendar highlights. Rough is fine.</p>
                    <textarea
                      id="notes"
                      className="input notes-input"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      aria-describedby="notes-hint notes-count"
                      aria-invalid={tooLong || undefined}
                      spellCheck
                    />
                    <div className="field-foot">
                      <p className={`hint num${tooLong ? " status-error" : ""}`} id="notes-count">
                        {count.toLocaleString("en")} of {LIMITS.maxChars.toLocaleString("en")} characters
                      </p>
                      <p className="hint">Not saved. Sent once to write your review.</p>
                    </div>
                  </div>
                  <div className="actions">
                    <button className="btn btn-primary" type="submit" disabled={phase.kind === "working"} aria-busy={phase.kind === "working"}>
                      {phase.kind === "working" ? "Writing your review" : "Write my review"}
                    </button>
                    <button className="btn btn-secondary" type="button" onClick={sample}>Try a sample year</button>
                  </div>
                </form>
              )}
            </div>

            <div className="sheet sheet-review" aria-live="polite">
              {phase.kind === "compose" && <How />}

              {phase.kind === "working" && (
                <div className="review" id="how">
                  <h2 className="t-title">Your review</h2>
                  <Status tone="info" icon={I.spin} live>Finding your wins and checking every quote against your notes. This takes about 10 seconds.</Status>
                </div>
              )}

              {phase.kind === "error" && (
                <div className="review" ref={errorRef} tabIndex={-1}>
                  <h2 className="t-title">Your review</h2>
                  <Status tone="error" icon={I.alert} live>{ERRORS[phase.code] ?? ERRORS.upstream}</Status>
                  <How compact />
                </div>
              )}

              {done && (
                <article className="review" aria-labelledby="review-title">
                  <div style={{ display: "grid", gap: "var(--s3)" }}>
                    <p className="t-small muted">{done.sample ? "Sample year: a made-up product designer" : "Your self-review"}</p>
                    <h2 id="review-title" className="t-title" ref={reviewHead} tabIndex={-1}>{done.review.headline || "My year"}</h2>
                    <Status tone="ok" icon={I.ok}>
                      {done.review.kept} {done.review.kept === 1 ? "claim" : "claims"}, backed by {receiptCount} {receiptCount === 1 ? "quote" : "quotes"} from your notes
                    </Status>
                    {done.review.dropped > 0 && (
                      <Status tone="info" icon={I.info}>
                        {done.review.dropped} {done.review.dropped === 1 ? "claim was" : "claims were"} left out: no matching words in your notes.
                      </Status>
                    )}
                  </div>

                  {done.review.themes.map((t, ti) => (
                    <section className="theme" key={ti} aria-labelledby={`theme-${ti}`}>
                      <h3 className="t-body strong theme-title" id={`theme-${ti}`}>
                        <span className={`swatch m${ti % 6}`} aria-hidden="true" />
                        {t.title}
                      </h3>
                      <ul className="wins">
                        {t.wins.map((w, wi) => (
                          <li className={`win${active === winId(ti, wi) ? " is-active" : ""}`} id={winId(ti, wi)} key={wi} tabIndex={-1}>
                            <p className="claim">{w.claim}</p>
                            {w.impact && <p className="muted">{w.impact}</p>}
                            <ul className="receipts" aria-label="Receipts">
                              {w.receipts.map((r, ri) => {
                                const id = markId({ theme: ti, win: wi, receipt: ri });
                                return (
                                  <li key={ri}>
                                    <button className="receipt" type="button" onClick={() => jumpTo(id, id)} aria-label={`Show this quote in your notes: ${r}`}>
                                      <Icon d={I.quote} size={16} />
                                      <span className={`receipt-text m${ti % 6}`}>{r}</span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}

                  {(done.review.growth.length > 0 || done.review.nextYear.length > 0) && (
                    <div className="lists">
                      {done.review.growth.length > 0 && (
                        <section aria-labelledby="growth">
                          <h3 className="t-body strong" id="growth">What I got better at</h3>
                          <ul className="plain-list">{done.review.growth.map((g, i) => <li key={i}>{g}</li>)}</ul>
                        </section>
                      )}
                      {done.review.nextYear.length > 0 && (
                        <section aria-labelledby="next">
                          <h3 className="t-body strong" id="next">Next year</h3>
                          <ul className="plain-list">{done.review.nextYear.map((g, i) => <li key={i}>{g}</li>)}</ul>
                        </section>
                      )}
                    </div>
                  )}

                  <div className="actions">
                    <button className="btn btn-primary" type="button" onClick={copy}><Icon d={I.copy} />Copy review</button>
                    <button className="btn btn-secondary" type="button" onClick={download}><Icon d={I.down} />Download as text</button>
                  </div>
                  {copied && <Status tone="ok" icon={I.ok} live>Copied. Paste it into your review form.</Status>}
                  {done.left !== undefined && <p className="hint">You can write {done.left} more {done.left === 1 ? "review" : "reviews"} today.</p>}
                </article>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="wrap foot t-small">
        <p>Receipts is free. Your notes are sent once to write your review, then dropped. Nothing is saved unless you choose to share.</p>
      </footer>
    </>
  );
}

function How({ compact }: { compact?: boolean }) {
  return (
    <div className="review" id="how">
      {!compact && <h2 className="t-title">How it works</h2>}
      <ol className="steps">
        <li><div><p className="strong">Paste your year</p><p className="muted">Notes, done lists, messages. The messier and more specific, the better.</p></div></li>
        <li><div><p className="strong">AI finds your wins</p><p className="muted">It groups them into themes and drafts each claim in plain words.</p></div></li>
        <li><div><p className="strong">Every claim gets a receipt</p><p className="muted">Each claim must quote your notes. We check every quote, and drop any claim we cannot match.</p></div></li>
      </ol>
    </div>
  );
}
