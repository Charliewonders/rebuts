// The privacy page says only what the code really does. If the code changes, change this page too.
import { PER_VISITOR_PER_DAY } from "../netlify/lib/quota.ts";

export const PRIVACY_UPDATED = "6 December 2026";

export function PrivacyPage() {
  return (
    <section className="band band-shared" aria-labelledby="privacy-title">
      <div className="wrap shared">
        <article className="sheet prose">
          <h1 className="t-title" id="privacy-title">Your notes and your privacy</h1>
          <p className="t-small muted">Last updated {PRIVACY_UPDATED}</p>

          <h2 className="t-body strong">The short version</h2>
          <ul>
            <li>You do not need an account. There are no cookies, no ads and no tracking scripts.</li>
            <li>Your notes are sent once, to write your review. We do not save them.</li>
            <li>Nothing about your review is kept unless you choose to make a share link.</li>
          </ul>

          <h2 className="t-body strong">What happens when you write a review</h2>
          <p>Your notes and your role go to our server, which sends them to an AI model to draft the review. The model is Claude Haiku by Anthropic. We reach it through Netlify AI Gateway, the service that hosts this site. Our server then checks every quote against your notes and sends the review back to you.</p>
          <p>We do not save your notes. Anthropic and Netlify handle them under their own privacy policies:{" "}
            <a className="link-inline" href="https://www.anthropic.com/legal/privacy" rel="noopener noreferrer">Anthropic privacy policy</a> and{" "}
            <a className="link-inline" href="https://www.netlify.com/privacy/" rel="noopener noreferrer">Netlify privacy policy</a>.
          </p>
          <p>Please leave out things you would not want to send, like other people's private details, passwords or health records.</p>

          <h2 className="t-body strong">What we keep, and for how long</h2>
          <ul>
            <li><strong>Your review, for 30 minutes.</strong> We hold the finished review, with its short quotes but not your full notes, so you can choose to share it. After 30 minutes it can no longer be shared, and it is deleted the next day anyone uses the site.</li>
            <li><strong>Share links, for 30 days.</strong> If you make a share link, we keep the review for 30 days. Your quotes are left out unless you tick the box to include them. You can delete the link at any time from the same browser. Expired links are deleted the next day anyone uses the site.</li>
            <li><strong>A daily count.</strong> To keep the site free, each visitor can write {PER_VISITOR_PER_DAY} reviews a day. We count this with a scrambled code made from your internet address and the date. We never store the address itself, and the code changes every day. Counts from past days are deleted the next day anyone uses the site.</li>
          </ul>

          <h2 className="t-body strong">What stays in your browser</h2>
          <p>When you make a share link, your browser keeps a private delete key for it, so you can delete the link later. Clearing your browser data removes the key. Nothing else is stored on your device.</p>

          <h2 className="t-body strong">Who can see a shared review</h2>
          <p>Anyone with the link. Links are long and random, and search engines are asked not to list them.</p>

          <h2 className="t-body strong">Hosting</h2>
          <p>Netlify hosts this site. Like any web host, it keeps standard request logs, under its own privacy policy.</p>
        </article>
      </div>
    </section>
  );
}

export function NotFoundPage() {
  return (
    <section className="band band-shared" aria-labelledby="nf-title">
      <div className="wrap shared">
        <div className="roll review">
          <p className="kicker">No receipt</p>
          <h1 className="t-title" id="nf-title">This page is not here</h1>
          <p>We looked for it in our notes and found nothing, so we will not make it up. The address may be mistyped, or the page may have moved.</p>
          <p className="total"><span>Pages found</span><span className="total-zero">0</span></p>
          <div className="actions"><a className="btn btn-primary" href="/">Go to Rebuts</a></div>
        </div>
      </div>
    </section>
  );
}
