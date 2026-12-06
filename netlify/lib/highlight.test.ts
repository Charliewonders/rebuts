import { test } from "node:test";
import assert from "node:assert/strict";
import { indexNotes, locate, marksFor, segments } from "../../src/highlight.ts";
import { SAMPLE_NOTES, SAMPLE_REVIEW } from "../../src/sample.ts";

test("locate maps a loose match back to the exact original text", () => {
  const notes = "Wrote the “How We\nDeploy” guide — used by all.";
  const hit = locate(indexNotes(notes), 'how we deploy" guide');
  assert.ok(hit);
  assert.equal(notes.slice(hit.start, hit.end), "How We\nDeploy” guide");
});

test("locate returns null for missing quotes", () => {
  assert.equal(locate(indexNotes("hello there world"), "goodbye world"), null);
});

test("every sample receipt is highlighted, and pieces rebuild the notes exactly", () => {
  const marks = marksFor(SAMPLE_NOTES, SAMPLE_REVIEW.themes);
  const total = SAMPLE_REVIEW.themes.flatMap((t) => t.wins.flatMap((w) => w.receipts)).length;
  assert.equal(marks.length, total);
  assert.equal(segments(SAMPLE_NOTES, marks).map((s) => s.text).join(""), SAMPLE_NOTES);
});

test("overlapping receipts keep the first", () => {
  const notes = "We shipped the new checkout in May and it worked well.";
  const marks = marksFor(notes, [{ wins: [{ receipts: ["shipped the new checkout in May", "new checkout in May and it worked"] }] }]);
  assert.equal(marks.length, 1);
});
