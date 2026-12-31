import assert from "node:assert/strict";
import { test } from "node:test";

import { sumKnown } from "@/features/fitness/activities/totals";
import {
  describeActivities,
  getLevel,
  LEVELS,
} from "@/features/fitness/overview/day-duration";

const labelOf = (minutes) => LEVELS[getLevel(minutes * 60)].label;

const describe = (...durations) =>
  describeActivities({ count: durations.length, duration: sumKnown(durations) });

test("each level starts exactly at its first minute", () => {
  assert.deepEqual([0, 1, 29, 30, 59, 60, 119, 120, 1440].map(labelOf), [
    "0",
    "<30m",
    "<30m",
    "30–59m",
    "30–59m",
    "1–2h",
    "1–2h",
    "2h+",
    "2h+",
  ]);
});

test("seconds never round a day up to the next level", () => {
  assert.deepEqual([1, 1799, 1800, 3599, 3600, 7199, 7200].map(getLevel), [
    1, 1, 2, 2, 3, 3, 4,
  ]);
});

test("an unknown duration has no level, not the one of zero", () => {
  assert.equal(getLevel(null), null);
  assert.equal(getLevel(0), 0);
});

test("a day tells its total duration and then its activities", () => {
  assert.equal(describe(3600, 2700), "1h 45m · 2 activities");
  assert.equal(describe(1800), "30m · 1 activity");
  assert.equal(describe(7200), "2h · 1 activity");
  assert.equal(describe(45), "<1m · 1 activity");
});

test("a day tells when durations are missing", () => {
  assert.equal(describe(null), "Duration not recorded · 1 activity");
  assert.equal(describe(null, null), "Duration not recorded · 2 activities");
  assert.equal(describe(2700, null), "45m · from 1 of 2 activities");
});
