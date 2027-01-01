import assert from "node:assert/strict";
import { test } from "node:test";

import { sumKnown } from "@/features/fitness/activities/totals";
import { rankSports } from "@/features/fitness/overview/sport-hours";
import { formatShare } from "@/lib/format-total";

const sport = (name, ...durations) => ({
  name,
  count: durations.length,
  duration: sumKnown(durations),
});

test("the sport with the most time comes first", () => {
  const { total, sports } = rankSports([
    sport("Running", 900),
    sport("Strength", 1800, 1200),
    sport("Cycling", 900),
  ]);
  assert.equal(total, 4800);
  assert.deepEqual(
    sports.map(({ name, share, length }) => [name, share, length]),
    [
      ["Strength", 0.625, 1],
      ["Cycling", 0.1875, 0.3],
      ["Running", 0.1875, 0.3],
    ],
  );
});

test("unknown durations are counted but not added", () => {
  const { total, count, known, sports } = rankSports([
    sport("Stretching", null),
    sport("Strength", 3600, null),
  ]);
  assert.deepEqual([total, count, known], [3600, 3, 1]);
  assert.deepEqual(
    sports.map(({ name, share }) => [name, share]),
    [
      ["Strength", 1],
      ["Stretching", null],
    ],
  );
});

test("there is no total without any duration", () => {
  assert.deepEqual(rankSports([]), { total: null, count: 0, known: 0, sports: [] });
  const { total, sports } = rankSports([sport("Stretching", null)]);
  assert.deepEqual([total, sports[0].share, sports[0].length], [null, null, null]);
});

test("a share is never rounded to nothing or to a whole", () => {
  assert.deepEqual([0, 0.004, 0.624, 0.996, 1].map(formatShare), [
    "0%",
    "<1%",
    "62%",
    ">99%",
    "100%",
  ]);
});
