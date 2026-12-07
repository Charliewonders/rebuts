import { test } from "node:test";
import assert from "node:assert/strict";
import { monthMentions, yearShape } from "../../src/months.ts";
import { marksFor } from "../../src/highlight.ts";
import { verifyReceipts } from "./receipts.ts";
import { SAMPLE_NOTES, SAMPLE_REVIEW } from "../../src/sample.ts";

test("finds full and short month names, but not the verb may", () => {
  const found = monthMentions("Jan: started.\nIn March we shipped.\nYou may say it slipped.\n- Sept. was calm.\nMay was rough.\nShe shipped it by November.").map((m) => m.month);
  assert.deepEqual(found, [0, 2, 8, 4]);
});

test("the sample year puts every receipt on the month it was written under", () => {
  const r = verifyReceipts(SAMPLE_REVIEW, SAMPLE_NOTES);
  const marks = marksFor(SAMPLE_NOTES, r.themes);
  const shape = yearShape(SAMPLE_NOTES, marks)!;
  const counts = shape.months.map((m) => m.receipts);
  assert.equal(counts.reduce((a, b) => a + b, 0) + shape.undated, marks.length);
  assert.equal(shape.undated, 0);
  assert.ok(counts[2] > 0, "March has receipts");
  assert.equal(counts[4], 0, "May has none: it was a rough month with no claims");
  assert.equal(counts[10], 0, "\"by November\" inside a line is not a month heading");
  assert.ok(shape.months[shape.busiest].receipts >= Math.max(...counts));
});

test("notes that name fewer than two months get no strip", () => {
  assert.equal(yearShape("March: shipped the new booking flow and ran tests.", []), null);
  assert.equal(yearShape("Shipped the new booking flow and ran tests.", []), null);
});
