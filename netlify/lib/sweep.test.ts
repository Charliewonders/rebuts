import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryKV } from "./store.ts";
import { dailySweep } from "./sweep.ts";

test("daily sweep removes old counts, stale held reviews and expired shares, once a day", async () => {
  const kv = memoryKV();
  const now = Date.UTC(2026, 11, 10, 9);
  await kv.set("quota/2026-12-09/all", 4);
  await kv.set("quota/2026-12-09/v/abc", 2);
  await kv.set("quota/2026-12-10/all", 1);
  await kv.set("held/old", { until: now - 1 });
  await kv.set("held/new", { until: now + 1000 });
  await kv.set("share/old", { until: now - 1 });
  await kv.set("share/live", { until: now + 1000 });
  assert.equal(await dailySweep(kv, now), 4);
  assert.deepEqual((await kv.list("")).sort(), ["held/new", "quota/2026-12-10/all", "share/live", "sweep/2026-12-10"]);
  await kv.set("held/old2", { until: now - 1 });
  assert.equal(await dailySweep(kv, now + 1000), 0, "runs once per day");
});
