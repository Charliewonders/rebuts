import { test } from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_NOTES, SAMPLE_REVIEW } from "../../src/sample.ts";
import { checkInput, toMarkdown, verifyReceipts } from "./receipts.ts";

test("the sample year passes the same receipts check as a live review", () => {
  assert.equal(checkInput(SAMPLE_NOTES), null);
  const checked = verifyReceipts(SAMPLE_REVIEW, SAMPLE_NOTES);
  assert.equal(checked.dropped, 0);
  const all = SAMPLE_REVIEW.themes.flatMap((t) => t.wins.flatMap((w) => w.receipts)).length;
  assert.equal(checked.themes.flatMap((t) => t.wins.flatMap((w) => w.receipts)).length, all);
});

test("the sample has no em dashes anywhere", () => {
  const md = toMarkdown(verifyReceipts(SAMPLE_REVIEW, SAMPLE_NOTES));
  assert.ok(!(SAMPLE_NOTES + md).includes("—"));
});
