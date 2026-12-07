import { test } from "node:test";
import assert from "node:assert/strict";
import { storyCards } from "../../src/story.ts";
import { verifyReceipts } from "./receipts.ts";
import { SAMPLE_NOTES, SAMPLE_REVIEW } from "../../src/sample.ts";

test("story has a cover, one card per theme, growth, next year and a close", () => {
  const cards = storyCards(verifyReceipts(SAMPLE_REVIEW, SAMPLE_NOTES));
  assert.equal(cards.length, 1 + SAMPLE_REVIEW.themes.length + 2 + 1);
  assert.equal(cards[0].kind, "cover");
  assert.equal(cards[1].kind, "theme");
  const last = cards.at(-1)!;
  assert.ok(last.kind === "total" && last.claims === 7 && last.receipts === 11);
  assert.equal(cards.at(-1)!.title, "7 claims. Every one has a receipt.");
});

test("a shared review without quotes makes cards without quotes", () => {
  const r = verifyReceipts(SAMPLE_REVIEW, SAMPLE_NOTES);
  const bare = { ...r, themes: r.themes.map((t) => ({ ...t, wins: t.wins.map((w) => ({ ...w, receipts: [] })) })) };
  assert.ok(storyCards(bare).every((c) => c.kind !== "theme" || !c.quote));
});
