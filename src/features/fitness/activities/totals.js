import { roundCanonical } from "@/lib/units";

/*
 * Totals of activities. A value that was not recorded is null, which is not the same as
 * a recorded zero: `sum` is null when nothing was recorded, and `known` tells how many
 * activities have a value.
 */

/**
 * The calories of one activity. Several devices measure the same effort, so their values
 * are alternatives and the highest one counts. A single device can record an activity in
 * parts, for example after a break, so its own recordings add up.
 */
export function getActivityCalories(recordings) {
  const byDevice = new Map();
  for (const { idDevice, calories } of recordings) {
    if (calories === null) continue;
    byDevice.set(idDevice, (byDevice.get(idDevice) ?? 0) + calories);
  }
  return byDevice.size ? Math.max(...byDevice.values()) : null;
}

export function sumKnown(values) {
  const known = values.filter((value) => value !== null);
  return {
    sum: known.length ? known.reduce((sum, value) => sum + value, 0) : null,
    known: known.length,
  };
}

/** The totals of one day, from all its activities. */
export function getDayTotals(activities) {
  const distance = sumKnown(activities.map((activity) => activity.distance));
  return {
    duration: sumKnown(activities.map((activity) => activity.duration)).sum,
    calories: sumKnown(activities.map((activity) => activity.calories)).sum,
    // Adding decimals leaves binary rounding errors.
    distance: distance.sum && roundCanonical("distance", distance.sum),
  };
}

/**
 * Distributes days, each with its number of activities, over pages of about `size`
 * activities. A day is never split, so a long one can exceed the size.
 */
export function paginateDays(days, size) {
  const pages = [];
  let room = 0;
  for (const { date, count } of days) {
    if (count > room) {
      pages.push([]);
      room = size;
    }
    pages.at(-1).push(date);
    room -= count;
  }
  return pages;
}
