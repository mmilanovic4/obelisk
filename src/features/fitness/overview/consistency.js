/*
 * Streaks and the days of a year. Server only: it relies on the Temporal API. All dates
 * are the local calendar dates of the activities, so the length of a day never matters.
 */

const nextDay = (date) => Temporal.PlainDate.from(date).add({ days: 1 }).toString();

/** Groups active dates, oldest first, into runs without a day between them. */
function findStreaks(dates) {
  const streaks = [];
  for (const date of dates) {
    const last = streaks.at(-1);
    if (last && nextDay(last.to) === date) {
      last.to = date;
      last.days += 1;
    } else {
      streaks.push({ from: date, to: date, days: 1 });
    }
  }
  return streaks;
}

/**
 * `dates` are the days with an activity, each of them once and the oldest first. Those
 * after `today` do not count. A streak is null if there is none. The current one may end
 * yesterday, because today is not over yet. Of equally long ones the first is the longest.
 */
export function getConsistency(dates, today) {
  const past = dates.filter((date) => date <= today);
  const streaks = findStreaks(past);
  const last = streaks.at(-1);
  const isCurrent = !!last && (last.to === today || nextDay(last.to) === today);
  const lastDate = past.at(-1) ?? null;
  const month = today.slice(0, 7);
  return {
    current: isCurrent ? last : null,
    longest: streaks.reduce(
      (best, streak) => (best && best.days >= streak.days ? best : streak),
      null,
    ),
    lastDate,
    daysSinceLast: lastDate && Temporal.PlainDate.from(lastDate).until(today).days,
    month: {
      month,
      active: past.filter((date) => date.startsWith(month)).length,
      elapsed: Number(today.slice(-2)),
    },
  };
}

/**
 * The calendar of one year. A year outside the range from the first activity to today
 * becomes the closest one inside it, and without a `year` it is the current one.
 * `weeks` has a null for each place outside the year. `months` tells how many weeks each
 * one spans: a week belongs to the month that starts in it.
 */
export function resolveYear(year, dates, today) {
  const currentYear = Number(today.slice(0, 4));
  const firstYear = Math.min(currentYear, Number((dates[0] ?? today).slice(0, 4)));
  const shown = Math.min(currentYear, Math.max(firstYear, year ?? currentYear));

  const first = Temporal.PlainDate.from({ year: shown, month: 1, day: 1 });
  const offset = first.dayOfWeek - 1;
  const places = [
    ...Array(offset).fill(null),
    ...Array.from({ length: first.daysInYear }, (_, index) =>
      first.add({ days: index }).toString(),
    ),
  ];
  while (places.length % 7) places.push(null);
  const weekCount = places.length / 7;

  const starts = Array.from({ length: 12 }, (_, index) =>
    Math.floor((offset + first.with({ month: index + 1 }).dayOfYear - 1) / 7),
  );
  return {
    year: shown,
    previous: shown > firstYear ? shown - 1 : null,
    next: shown < currentYear ? shown + 1 : null,
    months: starts.map((start, index) => ({
      month: first
        .with({ month: index + 1 })
        .toString()
        .slice(0, 7),
      span: (starts[index + 1] ?? weekCount) - start,
    })),
    weeks: Array.from({ length: weekCount }, (_, index) =>
      places.slice(index * 7, index * 7 + 7),
    ),
  };
}
