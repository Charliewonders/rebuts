import { useEffect, useRef, useState } from "react";
import type { Checked } from "../netlify/lib/receipts.ts";
import { cardImage, storyCards } from "./story.ts";
import { I, Icon, Status } from "./ui.tsx";
import { Stamp } from "./Roll.tsx";

/** "See your year as a story": a modal with one card at a time, arrow keys or buttons, and image save. */
export function StoryButton({ review }: { review: Checked }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(0);
  const [saved, setSaved] = useState(false);
  const cards = storyCards(review);
  const card = cards[i];

  useEffect(() => setSaved(false), [i]);

  const go = (n: number) => setI(Math.max(0, Math.min(cards.length - 1, n)));
  async function save() {
    const blob = await cardImage(card);
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), { href: url, download: `my-year-${i + 1}.png` }).click();
    URL.revokeObjectURL(url);
    setSaved(true);
  }

  return (
    <>
      <button className="btn btn-secondary" type="button" onClick={() => { setI(0); ref.current?.showModal(); }}>
        <Icon d={I.story} />See it as a story
      </button>
      <dialog
        ref={ref}
        className="story"
        aria-labelledby="story-title"
        onKeyDown={(e) => { if (e.key === "ArrowRight") go(i + 1); if (e.key === "ArrowLeft") go(i - 1); }}
        onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }}
      >
        <div className="story-inner">
          <div className="story-top">
            <h2 className="t-body strong" id="story-title">Your year as a story</h2>
            <button className="btn btn-secondary btn-icon" type="button" onClick={() => ref.current?.close()} aria-label="Close story">
              <Icon d={I.close} />
            </button>
          </div>
          <figure className={`card card-${card.kind}`} aria-roledescription="card" aria-label={`Card ${i + 1} of ${cards.length}`}>
            <div className="card-paper">
              <p className="card-kicker">{card.kicker}</p>
              {card.kind === "theme" && <p className="card-count"><span className={`swatch m${card.mark}`} aria-hidden="true" /> <span aria-hidden="true">&times;{card.count}</span><span className="sr-only">{card.count === 1 ? "1 quote" : `${card.count} quotes`}</span></p>}
              <p className="card-title">{card.title}</p>
              {(card.kind === "theme" || card.kind === "list") && card.lines.length > 0 && <ul className="card-lines">{card.lines.map((l, k) => <li key={k}>{l}</li>)}</ul>}
              {card.kind === "theme" && card.quote && <p className="card-quote"><span className={`m${card.mark}`}>{card.quote}</span></p>}
              {card.kind === "total" && (
                <div>
                  <p className="card-total"><span>Claims</span><span>{card.claims}</span></p>
                  <p className="card-total"><span>Receipts</span><span>{card.receipts}</span></p>
                  <p className="card-total"><span>Made up</span><span className="zero">0</span></p>
                </div>
              )}
              {card.kind === "total" && <Stamp className="card-stamp" />}
              <p className="card-brand"><span lang="ca">Rebuts</span> <em className="gloss">receipts</em></p>
            </div>
          </figure>
          <div className="story-nav">
            <button className="btn btn-secondary btn-icon" type="button" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous card"><Icon d={I.prev} /></button>
            <p className="t-small num" aria-live="polite">Card {i + 1} of {cards.length}</p>
            <button className="btn btn-secondary btn-icon" type="button" onClick={() => go(i + 1)} disabled={i === cards.length - 1} aria-label="Next card"><Icon d={I.next} /></button>
          </div>
          <div className="actions">
            <button className="btn btn-primary" type="button" onClick={save}><Icon d={I.image} />Save this card as an image</button>
          </div>
          {saved && <Status tone="ok" icon={I.ok} live>Saved to your downloads.</Status>}
        </div>
      </dialog>
    </>
  );
}
