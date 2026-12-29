import assert from "node:assert/strict";
import { test } from "node:test";

import { getToday } from "@/features/fitness/activities/period";
import { getConsistency, resolveYear } from "@/features/fitness/overview/consistency";

const TODAY = "2026-12-29";

/** The number of days of the current and the longest streak. */
const streaks = (dates, today = TODAY) => {
  const { current, longest } = getConsistency(dates, today);
  return [current?.days ?? 0, longest?.days ?? 0];
};

test("consecutive days up to today are the current and the longest streak", () => {
  const result = getConsistency(["2026-12-27", "2026-12-28", "2026-12-29"], TODAY);
  const streak = { from: "2026-12-27", to: "2026-12-29", days: 3 };
  assert.deepEqual(result, {
    current: streak,
    longest: streak,
    lastDate: "2026-12-29",
    daysSinceLast: 0,
    month: { month: "2026-12", active: 3, elapsed: 29 },
  });
});

test("today does not break a streak until it is over", () => {
  const dates = ["2026-12-27", "2026-12-28"];
  assert.deepEqual(getConsistency(dates, "2026-12-29").current, {
    from: "2026-12-27",
    to: "2026-12-28",
    days: 2,
  });
  assert.equal(getConsistency(dates, "2026-12-29").daysSinceLast, 1);
  assert.equal(getConsistency(dates, "2026-12-30").current, null);
  assert.equal(getConsistency(dates, "2026-12-30").daysSinceLast, 2);
});

test("a day without an activity interrupts a streak", () => {
  const first = ["2026-12-01", "2026-12-02", "2026-12-03"];
  assert.deepEqual(streaks([...first, "2026-12-28", "2026-12-29"]), [2, 3]);
  assert.deepEqual(streaks([...first, "2026-12-05"]), [0, 3]);
});

test("of equally long streaks the first is the longest", () => {
  const dates = ["2026-11-01", "2026-11-02", "2026-12-28", "2026-12-29"];
  assert.equal(getConsistency(dates, TODAY).longest.from, "2026-11-01");
});

test("without any activity there is nothing to count from", () => {
  assert.deepEqual(getConsistency([], TODAY), {
    current: null,
    longest: null,
    lastDate: null,
    daysSinceLast: null,
    month: { month: "2026-12", active: 0, elapsed: 29 },
  });
});

test("future dates do not count", () => {
  const result = getConsistency(["2026-12-29", "2026-12-30", "2026-12-31"], TODAY);
  assert.deepEqual([result.current.days, result.longest.days], [1, 1]);
  assert.deepEqual([result.lastDate, result.month.active], ["2026-12-29", 1]);
  assert.equal(getConsistency(["2027-01-01"], TODAY).lastDate, null);
});

test("streaks continue over the end of a month, a year and February", () => {
  assert.deepEqual(
    streaks(["2026-12-30", "2026-12-31", "2027-01-01"], "2027-01-01"),
    [3, 3],
  );
  assert.deepEqual(
    streaks(["2028-02-28", "2028-02-29", "2028-03-01"], "2028-03-01"),
    [3, 3],
  );
  assert.deepEqual(streaks(["2026-02-28", "2026-03-01"], "2026-03-01"), [2, 2]);
  // 2028 is a leap year, so a day is missing here.
  assert.deepEqual(streaks(["2028-02-28", "2028-03-01"], "2028-03-01"), [1, 1]);
});

test("active days are only those of the current month", () => {
  const dates = ["2025-12-05", "2026-11-30", "2026-12-01"];
  assert.deepEqual(getConsistency(dates, "2026-12-01").month, {
    month: "2026-12",
    active: 1,
    elapsed: 1,
  });
});

test("changes of the clocks neither add nor remove a day", () => {
  assert.deepEqual(
    streaks(["2026-03-28", "2026-03-29", "2026-03-30"], "2026-03-30"),
    [3, 3],
  );
  assert.deepEqual(
    streaks(["2026-10-24", "2026-10-25", "2026-10-26"], "2026-10-26"),
    [3, 3],
  );
  assert.equal(getConsistency(["2026-03-28"], "2026-04-01").daysSinceLast, 4);
});

test("the timezone of the user decides which day it is", () => {
  const now = Temporal.Instant.from("2026-12-29T23:30:00Z");
  const dates = ["2026-12-28", "2026-12-29", "2026-12-30"];
  const inTimezone = (timezone) => getConsistency(dates, getToday(timezone, now));
  assert.equal(inTimezone("Europe/Belgrade").current.days, 3);
  assert.equal(inTimezone("America/New_York").current.days, 2);
  assert.equal(inTimezone("America/New_York").lastDate, "2026-12-29");
});

test("a year has whole weeks from Monday and each of its days once", () => {
  // 2028 is a leap year. 2040 is one that starts on a Sunday, so it needs 54 weeks.
  for (const [year, dayCount, weekCount] of [
    [2026, 365, 53],
    [2028, 366, 53],
    [2040, 366, 54],
  ]) {
    const { weeks, months } = resolveYear(year, [], `${year}-12-31`);
    const days = weeks.flat().filter(Boolean);
    assert.equal(weeks.length, weekCount);
    assert.ok(weeks.every((week) => week.length === 7));
    assert.equal(new Set(days).size, dayCount);
    assert.deepEqual([days[0], days.at(-1)], [`${year}-01-01`, `${year}-12-31`]);
    assert.equal(Temporal.PlainDate.from(weeks[1][0]).dayOfWeek, 1);

    assert.equal(months.length, 12);
    let start = 0;
    for (const { month, span } of months) {
      assert.ok(weeks[start].includes(`${month}-01`));
      start += span;
    }
    assert.equal(start, weekCount);
  }
});

test("the years go from the first activity to the current one", () => {
  const dates = ["2024-05-01", "2026-12-29", "2027-01-05"];
  const years = (year, active = dates) => {
    const shown = resolveYear(year, active, TODAY);
    return [shown.previous, shown.year, shown.next];
  };
  assert.deepEqual(years(undefined), [2025, 2026, null]);
  assert.deepEqual(years(2025), [2024, 2025, 2026]);
  assert.deepEqual(years(2024), [null, 2024, 2025]);
  assert.deepEqual(years(1950), [null, 2024, 2025]);
  assert.deepEqual(years(2027), [2025, 2026, null]);
  assert.deepEqual(years(2020, []), [null, 2026, null]);
  assert.deepEqual(years(undefined, ["2027-01-05"]), [null, 2026, null]);
});
