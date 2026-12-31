import { formatTotalDuration } from "@/lib/format-total";

/*
 * What the heatmap tells about the time of a day. `duration` comes from `sumKnown`: its
 * `sum` has the seconds of all activities, or is null when none of them has a duration.
 */

const MINUTE = 60;

/** Each level starts at `from` seconds and ends where the next one starts. */
export const LEVELS = [
  { from: 0, label: "0" },
  { from: 1, label: "<30m" },
  { from: 30 * MINUTE, label: "30–59m" },
  { from: 60 * MINUTE, label: "1–2h" },
  { from: 120 * MINUTE, label: "2h+" },
];

/** The index in `LEVELS`, or null for an unknown duration, which is not a zero. */
export const getLevel = (seconds) =>
  seconds === null ? null : LEVELS.findLastIndex(({ from }) => seconds >= from);

/** For example "1h 45m · 2 activities". A sum of only some activities tells so. */
export function describeActivities({ count, duration }) {
  const { sum, known } = duration;
  const activities = `${count} ${count === 1 ? "activity" : "activities"}`;
  if (sum === null) return `Duration not recorded · ${activities}`;
  const source = known < count ? `from ${known} of ${activities}` : activities;
  return `${formatTotalDuration(sum)} · ${source}`;
}
