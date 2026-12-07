// "How it's built": for judges and curious people. Every number comes from the code, and the
// receipts demo runs the same check the server uses, live in the browser.
import { LIMITS, MODEL, isReceipt, normalise } from "../netlify/lib/receipts.ts";
import { DEFAULT_DAILY_CAP, DEFAULT_TOTAL_CAP, PER_VISITOR_PER_DAY } from "../netlify/lib/quota.ts";
import { I, Status } from "./ui.tsx";

const DEMO_NOTES = "March: new booking flow shipped. Drop-off on the dates screen went from 33% to 12% in the first month.";
const DEMO_FOUND = "Drop-off on the dates screen went from 33% to 12%";
const DEMO = [
  { claim: "I cut drop-off on the booking dates screen.", quote: DEMO_FOUND },
  { claim: "I doubled bookings this year.", quote: "Bookings doubled after the launch" },
];

export function HowPage() {
  const notes = normalise(DEMO_NOTES);
  const [before, after] = DEMO_NOTES.split(DEMO_FOUND);
  return (
    <section className="band band-shared" aria-labelledby="how-title">
      <div className="wrap shared">
        <article className="sheet prose">
          <h1 className="t-title" id="how-title">How Rebuts is built</h1>
          <p className="t-lead">Rebuts drafts your self-review with AI. Then it checks every quote against your notes, so nothing is made up.</p>

          <h2 className="t-body strong">The path of your notes</h2>
          <ol className="steps">
            <li><div><p className="strong">Your browser sends your notes once</p><p className="muted">They go to a Netlify Function. We do not save them.</p></div></li>
            <li><div><p className="strong">Netlify AI Gateway reaches the model</p><p className="muted">The function asks Claude Haiku ({MODEL}) for themes and claims. AI Gateway gives the function its key, so there is no API key in the code or in the site settings.</p></div></li>
            <li><div><p className="strong">The reply comes back in a fixed shape</p><p className="muted">Themes, claims and quotes, in a format the model must follow. A reply that is cut off is never used.</p></div></li>
            <li><div><p className="strong">The server checks every quote</p><p className="muted">It looks for each quote in your notes. A quote that is not there is removed. A claim left with no quote is dropped, and you are told how many.</p></div></li>
            <li><div><p className="strong">You see the review beside your notes</p><p className="muted">Each quote is highlighted where it came from. Select one to jump to it.</p></div></li>
          </ol>

          <h2 className="t-body strong">The receipts check, live</h2>
          <p>This runs in your browser right now, with the same code the server uses.</p>
          <div className="demo">
            <p className="demo-notes">{before}<mark className="m0">{DEMO_FOUND}</mark>{after}</p>
            <ul className="demo-claims" aria-label="Two claims, checked against the notes above">
              {DEMO.map((d) => {
                const ok = isReceipt(d.quote, notes);
                return (
                  <li key={d.claim} className="demo-claim">
                    <p className="strong">{d.claim}</p>
                    <p className="muted">Quote: “{d.quote}”</p>
                    {ok
                      ? <Status tone="ok" icon={I.ok}>Found in the notes. Kept.</Status>
                      : <Status tone="error" icon={I.alert}>Not in the notes. Dropped.</Status>}
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="t-small muted">The check compares letters and numbers only, so case, punctuation and line breaks never cause a false miss. A quote needs at least three words.</p>

          <h2 className="t-body strong">Why AI Gateway</h2>
          <ul>
            <li><strong>No keys to leak.</strong> The gateway hands the function its key. There is nothing secret in the code.</li>
            <li><strong>One place to pay.</strong> AI use comes out of the same Netlify credits as the hosting.</li>
            <li><strong>One line to change the model.</strong> The model name lives in one place in the code.</li>
          </ul>

          <h2 className="t-body strong">Built to stay free</h2>
          <ul>
            <li>Each visitor can write {PER_VISITOR_PER_DAY} reviews a day.</li>
            <li>The whole site can write {DEFAULT_DAILY_CAP} a day, and {DEFAULT_TOTAL_CAP} in total. That puts a hard ceiling on what it can ever spend.</li>
            <li>Notes can be up to {LIMITS.maxChars.toLocaleString("en")} characters. A failed AI call does not use up a try.</li>
            <li>“Try a sample year” shows everything with no AI call at all.</li>
          </ul>

          <h2 className="t-body strong">Private by design</h2>
          <p>No accounts, cookies, ads or tracking. Notes are never stored. Share links leave out your quotes unless you choose to include them. <a className="link-inline" href="/privacy">Read the privacy page</a>.</p>

          <h2 className="t-body strong">Built with</h2>
          <p>Netlify Functions, Netlify Blobs, Netlify AI Gateway and Claude Haiku 5.5, with Vite and Preact. Fonts: Big Shoulders Display and Figtree. The <a className="link-inline" href="https://github.com/Charliewonders/rebuts" rel="noopener noreferrer">source code</a> is open.</p>
        </article>
      </div>
    </section>
  );
}
