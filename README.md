# Rebuts

*rebuts* (Catalan, said "ruh-BOOTS"): receipts.

**Your year, with receipts.** Paste your notes from this year. Get a self-review where every claim quotes your own words, so nothing is made up.

Built for [Netlify Unwrapped](https://www.netlify.com/unwrapped/), Track 2: work tools or year in review. Featured primitive: **Netlify AI Gateway**.

Live: **https://rebuts.netlify.app**

![Rebuts: the sample year, notes highlighted beside the review](screenshots/sample-1280-dark.png)

## Why it exists

December is review season, and most people dread the self-review. They forget half of what they did, and AI writing tools make it worse: they fill gaps with confident, invented wins. Rebuts does the opposite. Every claim must quote your own notes, and the server checks each quote before you see it.

## How it works

1. You paste your notes: done lists, standup notes, messages to your manager. Rough is fine.
2. Our function sends them through **Netlify AI Gateway** to Claude Haiku (`claude-haiku-5-5`), asking for themes and claims, each with exact quotes.
3. The server checks every quote against your notes (letters and digits only, any case, any punctuation). A quote that is not really there is removed. A claim left with no quote is dropped, and you are told how many.
4. You see the review beside your notes. Every quote is highlighted in its theme's colour. Select one and it jumps to the line in your notes, and back.
5. Copy it, download it, see it as a story (and save each card as an image), or make a share link.

```mermaid
flowchart LR
  A[Browser: your notes] -->|POST /api/review| B[Netlify Function]
  B -->|daily limits| C[(Netlify Blobs)]
  B -->|messages API| D[Netlify AI Gateway]
  D --> E[Claude Haiku]
  E -->|themes, claims, quotes| B
  B -->|verifyReceipts: drop any claim whose quote is not in the notes| A
  A -->|opt in: POST /api/share| F[Netlify Function]
  F -->|review only, 30 days| C
  G[Anyone with the link] -->|/r/:id| H[Function: page with link preview] --> C
```

## How AI Gateway is used

AI Gateway is the core of the app, not a side feature. `netlify/lib/gateway.ts` calls the Anthropic messages API at the `ANTHROPIC_BASE_URL` that AI Gateway sets for functions, with the key it injects. There is no API key in this repo or in the site settings.

## Privacy by design

- No accounts, cookies, ads or analytics.
- Notes are never stored. The finished review (short quotes, not the notes) is held for 30 minutes so you can choose to share it.
- Shares leave out your quotes unless you tick a box, last 30 days, and can be deleted with a key that only your browser has.
- Daily limits use a hash of IP address and date. No raw IP is stored.
- A daily sweep deletes past counts, stale held reviews and expired shares.
- The full plain-words policy is at `/privacy` (`src/Pages.tsx`).

A page for judges, `/how` (`src/HowPage.tsx`), explains the flow and runs the receipts check live in the browser with the same code the server uses.

## Security and quality

- Strict security headers on every page and API answer (`netlify/lib/security.ts`): a Content Security Policy that allows only this site (no inline code, no third parties), HSTS, no framing, no referrer, and a locked-down permissions policy. The build writes them to `dist/_headers`; the functions add them to their own answers.
- Lighthouse on the production build: performance 94 to 100, accessibility 100, best practices 100, SEO 100 (phone and desktop).
- `scripts/e2e.mjs` walks the whole app with the keyboard only (write, jump to a receipt, copy, story, share, delete) on the production build with the real headers. It also fails if anything is blocked or a focused control has no visible focus ring.

## Keeping a free plan safe

The Netlify Free plan has a fixed monthly credit pool for the whole team. Rebuts is built so it cannot drain it:

- Each visitor can write 5 reviews a day, the whole site has a daily cap (`RECEIPTS_DAILY_CAP`, default 20), and a lifetime budget (`RECEIPTS_TOTAL_CAP`, default 150 reviews) puts a hard ceiling on what the site can ever spend. Setting the daily cap to 0 switches the AI off at once; the sample year keeps working. A failed model call does not use up a try.
- Input is capped at 20,000 characters and output at 2,000 tokens, on a small, fast model.
- **Try a sample year** shows the full experience with no AI call at all.
- No Netlify Database (its compute billing would be the riskiest line on a free plan). Netlify Blobs holds the small amount of data we keep.

## Run it locally

Needs Node 24 or later.

```
npm install
npm test            # 41 unit tests
npm run api         # local API on :8787 with a stand-in model, no credits used
npm run dev         # app on http://localhost:5173
```

`npm run build` makes the production build (Preact instead of React, so phones download about 18 KB of compressed script). `node --experimental-strip-types scripts/shots.mjs` photographs every screen at seven widths (320 to 1536 px) in light and dark and runs axe on each (needs Microsoft Edge). `node --experimental-strip-types scripts/e2e.mjs` runs the keyboard-only test.

## Project map

| Path | What it does |
|---|---|
| `netlify/lib/receipts.ts` | Prompt, response parsing, the receipts check, Markdown export |
| `netlify/lib/gateway.ts` | The AI Gateway call |
| `netlify/lib/handlers.ts` | `/api/review` and `/api/share`: validation, same-origin check, limits |
| `netlify/lib/quota.ts`, `sweep.ts`, `shares.ts` | Daily limits, cleanup, share links |
| `netlify/functions/*.mts` | Thin Netlify Function wrappers |
| `src/App.tsx` | The page: notes, review, highlights |
| `src/highlight.ts` | Finds each quote's exact place in your notes |
| `src/story.ts`, `src/Story.tsx` | Story cards and image export |

## Built with

Vite, React (Preact in production), Netlify Functions, Netlify Blobs, Netlify AI Gateway. Fonts: Big Shoulders Display and Figtree (SIL Open Font License), self-hosted.

## Licence

MIT. See `LICENSE`.
