import assert from "node:assert/strict";
import { test } from "node:test";

import {
  getLatestDate,
  getToday,
  readTimezone,
  resolveMonth,
  resolvePeriod,
} from "@/lib/period";

const resolve = (period, timezone, now) => {
  const { from, to } = resolvePeriod(period, timezone, Temporal.Instant.from(now));
  return [from, to];
};

test("a period depends on the date where the user is", () => {
  // New Year's Eve in New York is already the new year in Belgrade.
  const now = "2026-12-31T23:30:00Z";
  assert.deepEqual(resolve("year", "America/New_York", now), [
    "2026-01-01",
    "2026-12-31",
  ]);
  assert.deepEqual(resolve("year", "Europe/Belgrade", now), ["2027-01-01", "2027-12-31"]);
  assert.deepEqual(resolve("month", "UTC", now), ["2026-12-01", "2026-12-31"]);
  assert.deepEqual(resolve("month", "Europe/Belgrade", now), [
    "2027-01-01",
    "2027-01-31",
  ]);
});

test("a week lasts from Monday to Sunday", () => {
  const week = ["2026-12-28", "2027-01-03"];
  assert.deepEqual(resolve("week", "UTC", "2026-12-28T00:00:00Z"), week);
  assert.deepEqual(resolve("week", "UTC", "2027-01-03T23:59:59Z"), week);
  assert.deepEqual(resolve("week", "UTC", "2026-12-27T23:59:59Z"), [
    "2026-12-21",
    "2026-12-27",
  ]);
  // The clocks change on this Sunday.
  assert.deepEqual(resolve("week", "Europe/Belgrade", "2026-03-29T21:59:59Z"), [
    "2026-03-23",
    "2026-03-29",
  ]);
  assert.equal(
    resolve("week", "Europe/Belgrade", "2026-03-29T22:00:00Z")[0],
    "2026-03-30",
  );
});

test("months end on their last day", () => {
  const end = (now) => resolve("month", "UTC", now)[1];
  assert.equal(end("2028-02-10T12:00:00Z"), "2028-02-29");
  assert.equal(end("2026-02-10T12:00:00Z"), "2026-02-28");
});

test("an unusable timezone cookie means UTC", () => {
  assert.equal(readTimezone("Europe/Belgrade"), "Europe/Belgrade");
  for (const value of [undefined, "", "Etc/Unknown", "Nowhere/City", "x".repeat(5000)]) {
    assert.equal(readTimezone(value), "UTC");
  }
});

test("the latest date is the user's own, to the minute", () => {
  const latest = (value, now) => getLatestDate(value, Temporal.Instant.from(now));
  // Midnight in Belgrade is at 23:00 UTC in winter and at 22:00 UTC in summer.
  assert.equal(latest("Europe/Belgrade", "2026-12-31T22:59:59Z"), "2026-12-31");
  assert.equal(latest("Europe/Belgrade", "2026-12-31T23:00:00Z"), "2027-01-01");
  assert.equal(latest("Europe/Belgrade", "2026-07-01T21:59:59Z"), "2026-07-01");
  assert.equal(latest("Europe/Belgrade", "2026-07-01T22:00:00Z"), "2026-07-02");
  // Behind UTC, its date is not enough.
  assert.equal(latest("America/New_York", "2027-01-01T04:59:59Z"), "2026-12-31");
  assert.equal(latest("America/New_York", "2027-01-01T05:00:00Z"), "2027-01-01");
});

test("without a usable timezone, today is never refused anywhere", () => {
  const now = "2026-12-31T10:00:00Z";
  const latest = (value, time) => getLatestDate(value, Temporal.Instant.from(time));
  for (const value of [undefined, "", "Nowhere/City"]) {
    assert.equal(latest(value, now), "2027-01-01");
    assert.equal(latest(value, "2026-12-31T09:59:59Z"), "2026-12-31");
    for (const timezone of ["Pacific/Kiritimati", "Europe/Belgrade", "Etc/GMT+12"]) {
      assert.ok(latest(timezone, now) <= latest(value, now));
    }
  }
});

test("today is the local date, also when the clocks change", () => {
  const today = (timezone, now) => getToday(timezone, Temporal.Instant.from(now));
  assert.equal(today("Europe/Belgrade", "2026-12-31T23:30:00Z"), "2027-01-01");
  assert.equal(today("America/New_York", "2026-12-31T23:30:00Z"), "2026-12-31");
  // These days have 23 and 25 hours.
  assert.equal(today("Europe/Belgrade", "2026-03-28T23:00:00Z"), "2026-03-29");
  assert.equal(today("Europe/Belgrade", "2026-03-29T21:59:59Z"), "2026-03-29");
  assert.equal(today("Europe/Belgrade", "2026-10-24T22:00:00Z"), "2026-10-25");
  assert.equal(today("Europe/Belgrade", "2026-10-25T22:59:59Z"), "2026-10-25");
  assert.equal(today("Europe/Belgrade", "2026-10-25T23:00:00Z"), "2026-10-26");
});

const NOW = Temporal.Instant.from("2026-12-31T23:30:00Z");

test("the calendar opens on today, where the user is", () => {
  const { month, today, selected } = resolveMonth({}, "Europe/Belgrade", NOW);
  assert.deepEqual([month, today, selected], ["2027-01", "2027-01-01", "2027-01-01"]);
  assert.equal(resolveMonth({}, "America/New_York", NOW).selected, "2026-12-31");
});

test("a chosen day decides the month, and another month has no chosen day", () => {
  const day = resolveMonth({ day: "2026-02-28", month: "2025-01" }, "UTC", NOW);
  assert.deepEqual([day.month, day.selected], ["2026-02", "2026-02-28"]);
  assert.equal(resolveMonth({ month: "2026-11" }, "UTC", NOW).selected, null);
  assert.equal(resolveMonth({ month: "2026-12" }, "UTC", NOW).selected, "2026-12-31");
});

test("the calendar has whole weeks from Monday and crosses the year", () => {
  const december = resolveMonth({ month: "2026-12" }, "UTC", NOW);
  assert.deepEqual(
    [december.previous, december.next, december.from, december.to],
    ["2026-11", "2027-01", "2026-12-01", "2026-12-31"],
  );
  // The first is a Tuesday and the last a Thursday.
  assert.deepEqual(december.weeks[0].slice(0, 2), [null, "2026-12-01"]);
  assert.deepEqual(december.weeks.at(-1).slice(3), ["2026-12-31", null, null, null]);

  const counts = { "2021-02": 4, "2026-12": 5, "2026-08": 6, "2028-02": 5 };
  for (const [month, count] of Object.entries(counts)) {
    const { weeks, to } = resolveMonth({ month }, "UTC", NOW);
    assert.equal(weeks.length, count);
    assert.ok(weeks.every((week) => week.length === 7));
    assert.ok(weeks[1].every(Boolean));
    assert.equal(weeks.flat().filter(Boolean).at(-1), to);
  }
});
