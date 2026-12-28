import { sumKnown } from "@/features/fitness/activities/totals";
import { roundCanonical } from "@/lib/units";

/*
 * What the sets of an exercise add up to. Weights are in kg and are used as recorded. A
 * null weight means no external or an unknown one, which is not zero: such a set has no
 * volume and no estimate. A metric without any usable set is null.
 */

/** The estimate is unreliable for more repetitions than this. */
export const MAX_ESTIMATE_REPS = 10;

/** Removes binary rounding errors, so that equal results also compare as equal. */
const round = (value) => roundCanonical("weight", value);

/** The Epley formula. */
export function estimateOneRepMax({ weight, reps }) {
  if (!weight || reps < 1 || reps > MAX_ESTIMATE_REPS) return null;
  return reps === 1 ? weight : round(weight * (1 + reps / 30));
}

export function getVolume(sets) {
  const { sum } = sumKnown(
    sets.map(({ weight, reps }) => (weight === null ? null : weight * reps)),
  );
  return sum === null ? null : round(sum);
}

/** The first of the best items. `compare` is positive if its first argument is better. */
const findBest = (items, compare) =>
  items.reduce(
    (best, item) => (best === null || compare(item, best) > 0 ? item : best),
    null,
  );

/** Of equal weights the one with more repetitions is better, and the other way around. */
const byWeight = (a, b) => a.weight - b.weight || a.reps - b.reps;
const byReps = (a, b) => a.reps - b.reps || (a.weight ?? -1) - (b.weight ?? -1);
const byValue = (a, b) => a.value - b.value;

export const findHeaviestSet = (sets) =>
  findBest(
    sets.filter((set) => set.weight !== null),
    byWeight,
  );

/** The highest estimate as `value`, with the set that it comes from. */
export const findBestEstimate = (sets) =>
  findBest(
    sets
      .map((set) => ({ value: estimateOneRepMax(set), set }))
      .filter(({ value }) => value !== null),
    byValue,
  );

export const findMostReps = (sets) => findBest(sets, byReps);

/** The totals of any number of sets. `weighted` tells how many of them have a weight. */
export const getSetTotals = (sets) => ({
  sets: sets.length,
  weighted: sets.filter((set) => set.weight !== null).length,
  reps: sets.length ? sets.reduce((sum, set) => sum + set.reps, 0) : null,
  volume: getVolume(sets),
});

/**
 * The totals of a whole activity, or null if it has no exercises or its sport does not
 * accept any. An exercise that the activity contains twice counts twice, as it does in the
 * list of activities.
 */
export const getActivityTotals = ({ sport, exercises }) =>
  sport.usesExercises && exercises.length > 0
    ? {
        exercises: exercises.length,
        ...getSetTotals(exercises.flatMap((exercise) => exercise.sets)),
      }
    : null;

/**
 * The best of all `sessions`, which must be in chronological order: whoever repeats a
 * record does not take it over. Each record names its session.
 */
export function getRecords(sessions) {
  const find = (getBest, compare) =>
    findBest(
      sessions
        .map((session) => ({ session, best: getBest(session.sets) }))
        .filter(({ best }) => best !== null),
      (a, b) => compare(a.best, b.best),
    );
  return {
    heaviest: find(findHeaviestSet, byWeight),
    estimate: find(findBestEstimate, byValue),
    volume: find(getVolume, (a, b) => a - b),
    reps: find(findMostReps, byReps),
  };
}
