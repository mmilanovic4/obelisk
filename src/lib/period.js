/*
 * Resolves periods such as "this week" to dates. Server only: it relies on the
 * Temporal API. An activity keeps the local date of its own place, so only today's date
 * depends on where the user is now.
 */

/** The timezone from the cookie, or UTC until the browser has sent a valid one. */
export function readTimezone(value, fallback = "UTC") {
  try {
    return Temporal.Now.zonedDateTimeISO(value ?? fallback).timeZoneId;
  } catch {
    return fallback;
  }
}

const toPlainToday = (timezone, now) => now.toZonedDateTimeISO(timezone).toPlainDate();

/** The date it is now, where the user is. */
export const getToday = (timezone, now = Temporal.Now.instant()) =>
  toPlainToday(timezone, now).toString();

/**
 * The latest date that is not in the future for the user, by the timezone from the cookie.
 * If that is missing or unknown here, it is the latest date that has begun anywhere on
 * Earth (UTC+14), so that today is never refused.
 */
export const getLatestDate = (value, now = Temporal.Now.instant()) =>
  getToday(readTimezone(value, "Etc/GMT-14"), now);

/** The first and last date of the whole period. Weeks start on Monday. */
export function resolvePeriod(period, timezone, now = Temporal.Now.instant()) {
  const today = toPlainToday(timezone, now);
  const from = {
    week: () => today.subtract({ days: today.dayOfWeek - 1 }),
    month: () => today.with({ day: 1 }),
    year: () => today.with({ month: 1, day: 1 }),
  }[period]();
  const to = from.add({ [`${period}s`]: 1 }).subtract({ days: 1 });
  return { from: from.toString(), to: to.toString() };
}

/**
 * The month that the calendar shows: the one of the chosen `day`, else the chosen
 * `month`, else the current one. Without a chosen day, today is selected if it is in
 * that month. `weeks` has a null for each place outside the month.
 */
export function resolveMonth({ month, day }, timezone, now = Temporal.Now.instant()) {
  const today = getToday(timezone, now);
  const shown = Temporal.PlainYearMonth.from(day ?? month ?? today);
  const first = shown.toPlainDate({ day: 1 });
  const dates = Array.from({ length: shown.daysInMonth }, (_, index) =>
    first.add({ days: index }).toString(),
  );
  const places = [...Array(first.dayOfWeek - 1).fill(null), ...dates];
  while (places.length % 7) places.push(null);
  return {
    month: shown.toString(),
    previous: shown.subtract({ months: 1 }).toString(),
    next: shown.add({ months: 1 }).toString(),
    today,
    selected: day ?? (dates.includes(today) ? today : null),
    from: dates[0],
    to: dates.at(-1),
    weeks: Array.from({ length: places.length / 7 }, (_, index) =>
      places.slice(index * 7, index * 7 + 7),
    ),
  };
}
