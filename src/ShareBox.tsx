import { useState } from "react";
import { createShare, removeShare, type Made } from "./share.ts";
import { I, Icon, Status, shortDate } from "./ui.tsx";

const SHARE_ERRORS: Record<string, string> = {
  expired: "This review is more than 30 minutes old, so it can no longer be shared. Write it again to get a fresh one.",
  network: "Could not reach Receipts. Check your connection, then try again.",
};

export function ShareBox({ heldId }: { heldId?: string }) {
  const [withReceipts, setWithReceipts] = useState(false);
  const [state, setState] = useState<{ kind: "idle" } | { kind: "busy" } | { kind: "made"; made: Made } | { kind: "deleted" } | { kind: "error"; code: string }>({ kind: "idle" });
  const [copied, setCopied] = useState(false);

  if (!heldId) {
    return (
      <section className="share" aria-labelledby="share-title">
        <h3 className="t-body strong" id="share-title">Share</h3>
        <Status tone="info" icon={I.info}>Share links work for your own review. Write yours to get one.</Status>
      </section>
    );
  }

  async function make() {
    setState({ kind: "busy" });
    const r = await createShare(heldId!, withReceipts);
    setState("error" in r ? { kind: "error", code: r.error } : { kind: "made", made: r });
  }

  return (
    <section className="share" aria-labelledby="share-title">
      <h3 className="t-body strong" id="share-title">Share</h3>
      {state.kind === "made" ? (
        <>
          <div className="field">
            <label className="label" htmlFor="share-url">Your link</label>
            <div className="copy-row">
              <input id="share-url" className="input" readOnly value={state.made.url} onFocus={(e) => e.currentTarget.select()} />
              <button className="btn btn-secondary" type="button" onClick={async () => { await navigator.clipboard.writeText(state.made.url); setCopied(true); }}>
                <Icon d={I.copy} />Copy link
              </button>
            </div>
          </div>
          <Status tone="ok" icon={I.ok} live>{copied ? "Link copied." : `Link created. It works until ${shortDate(state.made.until)}.`}</Status>
          <button className="link" type="button" onClick={async () => { if (await removeShare(state.made.id)) setState({ kind: "deleted" }); }}>
            <Icon d={I.trash} size={16} />&nbsp;Delete this link
          </button>
        </>
      ) : state.kind === "deleted" ? (
        <Status tone="ok" icon={I.ok} live>Link deleted. Anyone who opens it now sees that it no longer exists.</Status>
      ) : (
        <>
          <label className="check">
            <input type="checkbox" checked={withReceipts} onChange={(e) => setWithReceipts(e.target.checked)} aria-describedby="share-hint" />
            <span>Include the quotes from my notes</span>
          </label>
          <p className="hint" id="share-hint">Off by default. Without quotes, people see your claims but none of your notes. Links last 30 days, and you can delete yours at any time.</p>
          <div className="actions">
            <button className="btn btn-secondary" type="button" onClick={make} disabled={state.kind === "busy"} aria-busy={state.kind === "busy"}>
              <Icon d={I.link} />{state.kind === "busy" ? "Creating link" : "Create share link"}
            </button>
          </div>
          {state.kind === "error" && <Status tone="error" icon={I.alert} live>{SHARE_ERRORS[state.code] ?? SHARE_ERRORS.network}</Status>}
        </>
      )}
    </section>
  );
}
