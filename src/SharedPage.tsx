import { useEffect, useState } from "react";
import type { PublicShare } from "../netlify/lib/shares.ts";
import { ReviewBody } from "./ReviewBody.tsx";
import { StoryButton } from "./Story.tsx";
import { canDelete, removeShare } from "./share.ts";
import { I, Icon, Status, plural, receiptTotal, shortDate } from "./ui.tsx";
import { Totals } from "./Roll.tsx";

export function SharedPage({ id }: { id: string }) {
  const [state, setState] = useState<{ kind: "loading" } | { kind: "ok"; share: PublicShare } | { kind: "gone" } | { kind: "error" } | { kind: "deleted" }>({ kind: "loading" });

  useEffect(() => {
    fetch(`/api/share/${encodeURIComponent(id)}`)
      .then(async (r) => (r.ok ? setState({ kind: "ok", share: await r.json() }) : setState({ kind: r.status === 404 ? "gone" : "error" })))
      .catch(() => setState({ kind: "error" }));
  }, [id]);

  useEffect(() => {
    if (state.kind === "ok") document.title = `${state.share.review.headline || "My year"} | Rebuts`;
  }, [state]);

  return (
    <section className="band band-shared" aria-labelledby="shared-title">
      <div className="wrap shared">
        <div className={state.kind === "ok" ? "" : "sheet"}>
          {state.kind === "loading" && <Status tone="info" icon={I.spin} live>Opening the shared review</Status>}
          {(state.kind === "gone" || state.kind === "error" || state.kind === "deleted") && (
            <div className="review">
              <h1 className="t-title" id="shared-title">{state.kind === "deleted" ? "Link deleted" : "This review is not here"}</h1>
              <Status tone={state.kind === "error" ? "error" : "info"} icon={state.kind === "error" ? I.alert : I.info} live>
                {state.kind === "deleted" ? "Your link no longer works for anyone." : state.kind === "gone" ? "The link has expired or its author deleted it. Shared reviews last 30 days." : "Could not reach Rebuts. Check your connection, then reload."}
              </Status>
              <div className="actions"><a className="btn btn-primary" href="/">Write your own review</a></div>
            </div>
          )}
          {state.kind === "ok" && (
            <article className="review">
              <div className="roll">
                <div className="roll-head">
                  <p className="roll-shop" lang="ca">Rebuts</p>
                  <p className="t-small muted">A shared self-review, {shortDate(state.share.created)}</p>
                  <h1 className="t-title" id="shared-title">{state.share.review.headline || "My year"}</h1>
                  <Status tone="ok" icon={I.ok}>
                    {plural(state.share.review.kept, "claim", "claims")}, each checked against the author's own notes when it was written
                  </Status>
                </div>
                <ReviewBody review={state.share.review} level={2} />
                <Totals claims={state.share.review.kept} receipts={state.share.withReceipts ? receiptTotal(state.share.review.themes) : undefined} />
                {!state.share.withReceipts && <Status tone="info" icon={I.info}>The author chose to keep the quotes from their notes private.</Status>}
              </div>
              <div className="after-roll">
                <div className="actions">
                  <a className="btn btn-primary" href="/">Write your own review</a>
                  <StoryButton review={state.share.review} />
                </div>
                <p className="hint">This link works until {shortDate(state.share.until)}.</p>
                {canDelete(id) && (
                  <button className="link" type="button" onClick={async () => { if (await removeShare(id)) setState({ kind: "deleted" }); }}>
                    <Icon d={I.trash} size={16} />&nbsp;Delete this link
                  </button>
                )}
              </div>
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
