import { sumKnown } from "@/features/fitness/activities/totals";

/** 0.624 becomes "62%". Only a whole is 100%, and only nothing is 0%. */
export function formatShare(share) {
  const percent = Math.round(share * 100);
  if (percent === 0 && share > 0) return "<1%";
  if (percent === 100 && share < 1) return ">99%";
  return `${percent}%`;
}

/**
 * `sports` each have a `count` of activities and a `duration` from `sumKnown`. The one
 * with the most time comes first, and those without any duration come last. `share` is
 * the part of the total time, and `length` compares a sport to the first one.
 */
export function rankSports(sports) {
  const total = sumKnown(sports.map(({ duration }) => duration.sum)).sum;
  const longest = Math.max(0, ...sports.map(({ duration }) => duration.sum ?? 0));
  return {
    total,
    count: sports.reduce((sum, { count }) => sum + count, 0),
    known: sports.reduce((sum, { duration }) => sum + duration.known, 0),
    sports: sports
      .map((sport) => ({
        ...sport,
        share: sport.duration.sum === null ? null : sport.duration.sum / total,
        length: sport.duration.sum === null ? null : sport.duration.sum / longest,
      }))
      .sort(
        (a, b) =>
          (b.duration.sum ?? 0) - (a.duration.sum ?? 0) || a.name.localeCompare(b.name),
      ),
  };
}
