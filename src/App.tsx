import { useEffect, useMemo, useRef, useState } from "react";
import { LIMITS, toMarkdown, verifyReceipts, type Checked } from "../netlify/lib/receipts.ts";
import { marksFor, segments } from "./highlight.ts";
import { SAMPLE_NOTES, SAMPLE_REVIEW, SAMPLE_ROLE } from "./sample.ts";
import { I, Icon, Status, plural, receiptTotal, shortDate } from "./ui.tsx";
import { MonthStrip, ReceiptMark, Totals } from "./Roll.tsx";
import { yearShape } from "./months.ts";
import { ReviewBody, markId, winId } from "./ReviewBody.tsx";
import { ShareBox } from "./ShareBox.tsx";
import { StoryButton } from "./Story.tsx";
import { SharedPage } from "./SharedPage.tsx";
import { NotFoundPage, PrivacyPage } from "./Pages.tsx";
import { HowPage } from "./HowPage.tsx";

type Phase =
  | { kind: "compose" }
  | { kind: "working" }
  | { kind: "done"; review: Checked; notes: string; sample: boolean; left?: number; heldId?: string }
  | { kind: "error"; code: string };

const ERRORS: Record<string, string> = {
  too_short: `Add a bit more. Your notes need at least ${LIMITS.minChars} characters so there is something to quote.`,
  too_long: `That is more than ${LIMITS.maxChars.toLocaleString("en")} characters. Paste your strongest months first.`,
  visitor_limit: "You have written 5 reviews today, the daily limit. Try the sample year, or come back tomorrow.",
  daily_limit: "Rebuts has reached today's limit for everyone. Try the sample year, or come back tomorrow.",
  budget_spent: "Rebuts has written all the reviews it can for now. The sample year still shows how it works.",
  nothing_verified: "None of the claims could be matched to words in your notes, so nothing was kept. Add more detail, like what you did and what changed, then try again.",
  upstream: "The writing service did not answer. Your notes are still here. Try again in a minute.",
  unreadable: "The answer came back garbled. Your notes are still here. Try again.",
  no_gateway: "The writing service is not set up on this copy of the site. Try the sample year instead.",
  network: "Could not reach Rebuts. Check your connection, then try again.",
};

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
      setPhase({ kind: "done", review: data.review, notes, sample: false, left: data.left, heldId: data.heldId });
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
  const shape = useMemo(() => (done ? yearShape(done.notes, marks) : null), [done, marks]);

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

  const receiptCount = done ? receiptTotal(done.review.themes) : 0;
  const path = location.pathname.replace(/\/+$/, "") || "/";
  const sharedId = path.match(/^\/r\/([A-Za-z0-9_-]{8,40})$/)?.[1];
  const other = sharedId ? null : path === "/privacy" ? "privacy" : path === "/how" ? "how" : path === "/" ? null : "missing";

  return (
    <>
      <a className="skip" href={sharedId || other ? "#main" : "#work"}>{sharedId || other ? "Skip to content" : "Skip to your notes"}</a>
      <header className="wrap top">
        <a className="brand" href="/">
          <ReceiptMark />
          <span lang="ca" className="brand-word">Rebuts</span>
          <em className="gloss">receipts</em>
          <span className="sr-only">, home</span>
        </a>
        <nav className="top-links" aria-label="Site">
          {sharedId || other ? <a className="link" href="/">Write your review</a> : <a className="link" href="/how">How it's built</a>}
        </nav>
      </header>

      <main id="main">
        {sharedId ? <SharedPage id={sharedId} /> : other === "privacy" ? <PrivacyPage /> : other === "how" ? <HowPage /> : other === "missing" ? <NotFoundPage /> : (
          <>
        <section className="wrap hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="entry"><span lang="ca" className="entry-word">rebuts</span> <span className="muted">(ruh-BOOTS)</span> <span className="muted">Catalan, noun:</span> <em>receipts</em></p>
            <h1 id="hero-title" className="t-display">Your year, <em>with receipts.</em></h1>
            <p className="t-lead">Paste your notes from this year. Get a self-review where every claim quotes your own words.</p>
            <div className="actions">
              <a className="btn btn-primary" href="#work">Start with my notes</a>
              <button className="btn btn-secondary" type="button" onClick={() => { sample(); document.getElementById("work")?.scrollIntoView(); }}>Try a sample year</button>
            </div>
          </div>
          <HeroRoll />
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
                <form className="review-form" onSubmit={(e) => { e.preventDefault(); write(); }}>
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
                      placeholder={"March: shipped the new checkout. Drop-off fell from 33% to 12%.\nJune: ran 8 user tests and wrote a guide so anyone can run one."}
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
                <div className="how">
                  <h2 className="t-title">Your review</h2>
                  <Status tone="info" icon={I.spin} live>Printing your receipt. We check every quote against your notes first, so this takes about 10 seconds.</Status>
                </div>
              )}

              {phase.kind === "error" && (
                <div className="how" ref={errorRef} tabIndex={-1}>
                  <h2 className="t-title">Your review</h2>
                  <Status tone="error" icon={I.alert} live>{ERRORS[phase.code] ?? ERRORS.upstream}</Status>
                  <How compact />
                </div>
              )}

              {done && (
                <article className="review" aria-labelledby="review-title">
                  <div className="roll">
                    <div className="roll-head">
                      <p className="roll-shop" lang="ca">Rebuts</p>
                      <p className="t-small muted">{done.sample ? "Sample year: a made-up product designer" : [role.trim() || "Self-review", shortDate(Date.now())].join(", ")}</p>
                      <h2 id="review-title" className="t-title" ref={reviewHead} tabIndex={-1}>{done.review.headline || "My year"}</h2>
                      <Status tone="ok" icon={I.ok}>
                        {plural(done.review.kept, "claim", "claims")}, backed by {plural(receiptCount, "quote", "quotes")} from your notes
                      </Status>
                    </div>
                    {shape && <MonthStrip shape={shape} review={done.review} onJump={(t, w) => jumpTo(winId(t, w), winId(t, w))} />}
                    <ReviewBody review={done.review} active={active} onReceipt={(id) => jumpTo(id, id)} />
                    <Totals claims={done.review.kept} receipts={receiptCount} seed={done.review.headline + done.notes.length} />
                    <p className="t-small muted roll-foot">Each claim here quotes your notes. Keep this receipt.</p>
                  </div>

                  <div className="after-roll">
                    {done.review.dropped > 0 && (
                      <Status tone="info" icon={I.info}>
                        We left out {done.review.dropped} {done.review.dropped === 1 ? "claim" : "claims"} the AI wrote but your notes did not back up.
                      </Status>
                    )}
                    <div className="actions">
                      <button className="btn btn-primary" type="button" onClick={copy}><Icon d={I.copy} />Copy review</button>
                      <button className="btn btn-secondary" type="button" onClick={download}><Icon d={I.down} />Download as text</button>
                      <StoryButton review={done.review} />
                    </div>
                    {copied && <Status tone="ok" icon={I.ok} live>Copied. Paste it into your review form.</Status>}
                    {done.left !== undefined && <p className="hint">You can write {done.left} more {done.left === 1 ? "review" : "reviews"} today.</p>}
                    <ShareBox heldId={done.heldId} />
                  </div>
                </article>
              )}
            </div>
          </div>
        </section>
          </>
        )}
      </main>

      <footer className="wrap foot t-small">
        <p className="foot-sign">Thank you for being honest. No refunds on made-up claims.</p>
        <p>Rebuts is free. Your notes are sent once to write your review, and we do not save them. Nothing is kept unless you choose to share.</p>
        <nav className="foot-links" aria-label="Footer">
          <a className="link" href="/how">How it's built</a>
          <a className="link" href="/privacy">Privacy</a>
          <a className="link" href="https://github.com/Charliewonders/rebuts" rel="noopener noreferrer">Source code</a>
        </nav>
      </footer>
    </>
  );
}

/** How it works, printed as the receipt it describes: three line items, and what each one costs you. */
function How({ compact }: { compact?: boolean }) {
  const steps = [
    ["Paste your year", "Notes, done lists, messages. The messier and more specific, the better.", "1 min"],
    ["AI finds your wins", "It groups them into themes and drafts each claim in plain words.", "10 sec"],
    ["Every claim gets a receipt", "Each claim must quote your notes. We check every quote and drop any claim we cannot match.", "0 made up"],
  ];
  return (
    <div className={compact ? "" : "roll how-roll"} id="how">
      {!compact && <div className="roll-head"><p className="kicker">How it works</p><p className="roll-shop">Your order</p></div>}
      <ol className="steps">
        {steps.map(([t, d, cost]) => (
          <li key={t}><div><p className="strong">{t}</p><p className="muted">{d}</p></div><p className="step-cost">{cost}</p></li>
        ))}
      </ol>
      {!compact && <p className="t-small muted roll-foot">Total cost to you: nothing. Your notes are not saved.</p>}
    </div>
  );
}

/** The hero: the sample year, printed. Every number on it is counted from the real sample review. */
const SAMPLE_CHECKED = verifyReceipts(SAMPLE_REVIEW, SAMPLE_NOTES);
function HeroRoll() {
  const r = SAMPLE_CHECKED;
  return (
    <figure className="hero-roll" aria-label="Sample receipt: a review where every claim is counted against the notes">
      <div className="roll">
        <div className="roll-head">
          <p className="roll-shop" lang="ca">Rebuts</p>
          <p className="t-small muted">Sample year: a product designer</p>
        </div>
        {r.themes.slice(0, 2).map((t, ti) => (
          <div className="roll-sec" key={ti}>
            <p className="kicker theme-title"><span className={`swatch m${ti}`} aria-hidden="true" />{t.title}</p>
            <div className="roll-lines">
              {t.wins.map((w, wi) => (
                <p className="line" key={wi}>
                  <span>{w.claim}</span>
                  <span className="line-count"><span aria-hidden="true">&times;{w.receipts.length}</span><span className="sr-only">{plural(w.receipts.length, "quote", "quotes")}</span></span>
                </p>
              ))}
            </div>
          </div>
        ))}
        <p className="t-small muted">And {plural(r.themes.slice(2).reduce((n, t) => n + t.wins.length, 0), "more claim", "more claims")} below the fold.</p>
        <Totals claims={r.kept} receipts={receiptTotal(r.themes)} seed={r.headline} />
      </div>
    </figure>
  );
}
