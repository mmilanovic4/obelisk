import assert from "node:assert/strict";
import { test } from "node:test";

import {
  estimateOneRepMax,
  findBestEstimate,
  findHeaviestSet,
  findMostReps,
  getActivityTotals,
  getRecords,
  getSetTotals,
  getVolume,
} from "@/features/fitness/exercises/metrics";

/** Sets as [weight, reps]. */
const toSets = (...items) => items.map(([weight, reps]) => ({ weight, reps }));
const session = (id, ...items) => ({ id, sets: toSets(...items) });

test("the estimate follows the Epley formula", () => {
  assert.equal(estimateOneRepMax({ weight: 100, reps: 3 }), 110);
  assert.equal(estimateOneRepMax({ weight: 90, reps: 10 }), 120);
  assert.equal(estimateOneRepMax({ weight: 100, reps: 5 }), 116.6667);
});

test("a single repetition is its own estimate", () => {
  assert.equal(estimateOneRepMax({ weight: 142.5, reps: 1 }), 142.5);
});

test("only weighted sets of 1 to 10 repetitions have an estimate", () => {
  assert.equal(estimateOneRepMax({ weight: 60, reps: 11 }), null);
  assert.equal(estimateOneRepMax({ weight: 0, reps: 5 }), null);
  assert.equal(estimateOneRepMax({ weight: null, reps: 5 }), null);
  assert.equal(findBestEstimate(toSets([null, 5], [0, 5], [50, 12])), null);
});

test("the best estimate need not come from the heaviest set", () => {
  const sets = toSets([100, 1], [90, 8], [60, 30]);
  assert.deepEqual(findBestEstimate(sets), { value: 114, set: sets[1] });
  assert.equal(findHeaviestSet(sets), sets[0]);
});

test("volume leaves out sets without a weight", () => {
  assert.equal(getVolume(toSets([100, 5], [null, 20], [80, 10])), 1300);
  assert.equal(getVolume(toSets([0.1, 3], [0.2, 3])), 0.9);
});

test("an unavailable metric is not zero", () => {
  assert.equal(getVolume(toSets([null, 12])), null);
  assert.equal(getVolume(toSets([0, 12])), 0);
  assert.equal(findHeaviestSet(toSets([null, 12])), null);
  assert.deepEqual(findHeaviestSet(toSets([null, 12], [0, 8])), { weight: 0, reps: 8 });
  assert.deepEqual(getSetTotals([]), { sets: 0, weighted: 0, reps: null, volume: null });
  assert.deepEqual(getSetTotals(toSets([null, 12], [20, 8])), {
    sets: 2,
    weighted: 1,
    reps: 20,
    volume: 160,
  });
});

test("of equal weights or repetitions the better set counts", () => {
  assert.deepEqual(findHeaviestSet(toSets([100, 3], [100, 5], [100, 4])), {
    weight: 100,
    reps: 5,
  });
  assert.deepEqual(findMostReps(toSets([null, 12], [0, 12], [20, 12], [90, 5])), {
    weight: 20,
    reps: 12,
  });
});

test("a repeated record stays with the first session", () => {
  const first = session("first", [100, 5]);
  const { heaviest, estimate, volume, reps } = getRecords([
    session("before", [90, 5]),
    first,
    session("again", [100, 5]),
  ]);
  for (const record of [heaviest, estimate, volume, reps]) {
    assert.equal(record.session.id, "first");
  }
  assert.equal(estimate.best.value, 116.6667);
});

test("rounding errors do not decide between equal estimates", () => {
  // 100 × (1 + 3 / 30) is slightly more than 110 in binary.
  const { estimate } = getRecords([session("first", [110, 1]), session("later", [100, 3])]);
  assert.equal(estimate.session.id, "first");
});

test("each record can come from another session", () => {
  const records = getRecords([
    session("heavy", [140, 1]),
    session("volume", [100, 10], [100, 10]),
    session("reps", [null, 40]),
  ]);
  assert.deepEqual(
    Object.entries(records).map(([name, { session: { id }, best }]) => [name, id, best]),
    [
      ["heaviest", "heavy", { weight: 140, reps: 1 }],
      ["estimate", "heavy", { value: 140, set: { weight: 140, reps: 1 } }],
      ["volume", "volume", 2000],
      ["reps", "reps", { weight: null, reps: 40 }],
    ],
  );
});

test("bodyweight sessions only have a record for repetitions", () => {
  const { heaviest, estimate, volume, reps } = getRecords([session("a", [null, 15])]);
  assert.deepEqual([heaviest, estimate, volume], [null, null, null]);
  assert.equal(reps.best.reps, 15);
  assert.deepEqual(getRecords([session("empty")]).reps, null);
});

/** An activity as `getActivity` returns it, with the sets of each exercise. */
const activity = (usesExercises, ...exercises) => ({
  sport: { usesExercises },
  exercises: exercises.map((sets) => ({ sets: toSets(...sets) })),
});

test("an activity adds up all its exercises", () => {
  assert.deepEqual(
    getActivityTotals(activity(true, [[100, 5], [80, 10]], [[null, 12]], [])),
    { exercises: 3, sets: 3, weighted: 2, reps: 27, volume: 1300 },
  );
});

test("an activity tells an unavailable volume from zero", () => {
  const volume = (...exercises) => getActivityTotals(activity(true, ...exercises)).volume;
  assert.equal(volume([[null, 12]], [[null, 8]]), null);
  assert.equal(volume([[null, 12]], [[0, 8]]), 0);
});

test("without exercises there are no such totals", () => {
  assert.equal(getActivityTotals(activity(true)), null);
  assert.equal(getActivityTotals(activity(false)), null);
  // The sport decides, even if there were exercises.
  assert.equal(getActivityTotals(activity(false, [[100, 5]])), null);
});
