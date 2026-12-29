import assert from "node:assert/strict";
import { test } from "node:test";

import {
  completeDate,
  completeTime,
  formatDate,
  formatDuration,
  formatMonth,
  formatTime,
  formatWeekday,
  parseDate,
  parseTime,
} from "@/lib/datetime";

test("dates round-trip in every format", () => {
  for (const format of ["DMY_DOT", "DMY_SLASH", "MDY_SLASH", "YMD_DASH"]) {
    assert.equal(parseDate(formatDate("2026-03-09", format), format), "2026-03-09");
  }
  assert.equal(formatDate("2026-12-26", "DMY_DOT"), "26.12.2026");
  assert.equal(parseDate("6.1.2026.", "DMY_DOT"), "2026-01-06");
});

test("rejects text that is not a real date", () => {
  assert.equal(parseDate("31.02.2026", "DMY_DOT"), null);
  assert.equal(parseDate("12/26/2026", "DMY_SLASH"), null);
  assert.equal(parseDate("26.12.26", "DMY_DOT"), null);
  assert.equal(parseDate("today", "DMY_DOT"), null);
});

test("completes a date while it is typed", () => {
  const type = (keys, format) =>
    [...keys].reduce((text, key) => completeDate(text + key, format), "");
  assert.equal(type("26", "DMY_DOT"), "26.");
  assert.equal(type("2612", "DMY_DOT"), "26.12.");
  assert.equal(type("26122026", "DMY_DOT"), "26.12.2026");
  assert.equal(type("26122026", "DMY_SLASH"), "26/12/2026");
  assert.equal(type("12262026", "MDY_SLASH"), "12/26/2026");
  assert.equal(type("20261226", "YMD_DASH"), "2026-12-26");
  // Separators that are typed anyway, and days and months of one digit.
  assert.equal(type("26.12.2026.", "DMY_DOT"), "26.12.2026");
  assert.equal(type("6.1.2026", "DMY_DOT"), "06.01.2026");
  assert.equal(type("6/1/2026", "DMY_DOT"), "06.01.2026");
  // The last digit may still get another one after it.
  assert.equal(type("2026-1-6", "YMD_DASH"), "2026-01-6");
  assert.equal(parseDate("2026-01-6", "YMD_DASH"), "2026-01-06");
  // Nothing typed is dropped, so a mistake stays visible.
  assert.equal(type("261220261", "DMY_DOT"), "26.12.20261");
  assert.equal(type("today", "DMY_DOT"), "today");
  assert.equal(completeDate("26 Dec 2026", "DMY_DOT"), "26 Dec 2026");
  assert.equal(completeDate(" ", "DMY_DOT"), "");
});

test("reads pasted dates without separators or in ISO format", () => {
  for (const format of ["DMY_DOT", "DMY_SLASH", "MDY_SLASH", "YMD_DASH"]) {
    assert.equal(parseDate(" 2026-03-09 ", format), "2026-03-09");
    const digits = formatDate("2026-03-09", format).replace(/\D/g, "");
    assert.equal(parseDate(digits, format), "2026-03-09");
  }
  assert.equal(parseDate("2612.2026", "DMY_DOT"), "2026-12-26");
  assert.equal(parseDate("2612202", "DMY_DOT"), null);
  assert.equal(parseDate("2026-02-31", "DMY_DOT"), null);
  assert.equal(parseDate("", "DMY_DOT"), null);
});

test("never guesses which digits of a date belong together", () => {
  const unclear = [
    "26.1.20.26",
    "12.03.20-26",
    "261.2026",
    "26..1.2026",
    ".26.1.2026",
    "26.12.2026.1",
  ];
  for (const text of unclear) {
    assert.equal(completeDate(text, "DMY_DOT"), text);
    assert.equal(parseDate(text, "DMY_DOT"), null);
  }
  for (const text of ["26.122026", "26. 12. 2026.", "26 12 2026", "26/12-2026"]) {
    assert.equal(parseDate(text, "DMY_DOT"), "2026-12-26");
  }
});

test("times round-trip in both formats", () => {
  for (const time of ["00:00", "00:05", "11:59", "12:00", "18:30:15", "23:59"]) {
    assert.equal(parseTime(formatTime(time, "H12")), time);
    assert.equal(parseTime(formatTime(time, "H24")), time);
  }
  assert.equal(formatTime("00:05", "H12"), "12:05 AM");
  assert.equal(parseTime("6:30pm"), "18:30");
  assert.equal(parseTime("13:00 PM"), null);
  assert.equal(parseTime("24:00"), null);
});

test("completes a 24-hour time while it is typed", () => {
  const type = (keys) => [...keys].reduce((text, key) => completeTime(text + key), "");
  assert.equal(type("18"), "18:");
  assert.equal(type("1830"), "18:30");
  assert.equal(type("183015"), "18:30:15");
  assert.equal(type("18:30:15"), "18:30:15");
  assert.equal(type("6:30"), "06:30");
  assert.equal(type("6.30"), "06:30");
  // Nothing typed is dropped, and the other notation still works.
  assert.equal(type("1830155"), "18:30:155");
  assert.equal(type("6:30 pm"), "06:30 pm");
  assert.equal(parseTime(type("6:30 pm")), "18:30");
});

test("reads times without a colon", () => {
  assert.equal(parseTime("1830"), "18:30");
  assert.equal(parseTime("183015"), "18:30:15");
  assert.equal(parseTime("183"), null);
  assert.equal(parseTime("2460"), null);
  assert.equal(parseTime("18"), null);
  assert.equal(parseTime(""), null);
});

test("never guesses which digits of a time belong together", () => {
  for (const text of ["188:30", "123:45", "183:0", "18::30", ":18:30", "18:30:15:20"]) {
    assert.equal(completeTime(text), text);
    assert.equal(parseTime(text), null);
  }
  assert.equal(parseTime("1830:15"), "18:30:15");
});

test("formats durations", () => {
  assert.equal(formatDuration(3810), "1h 3m 30s");
  assert.equal(formatDuration(1326), "22m 6s");
  assert.equal(formatDuration(900), "15m");
  assert.equal(formatDuration(45), "45s");
  assert.equal(formatDuration(7200), "2h");
  assert.equal(formatDuration(5400), "1h 30m");
  assert.equal(formatDuration(3605), "1h 0m 5s");
  assert.equal(formatDuration(0), "0s");
});

test("names weekdays and months in any server timezone", () => {
  assert.equal(formatWeekday("2026-12-26"), "Sat");
  assert.equal(formatWeekday("2024-02-29"), "Thu");
  assert.equal(formatMonth("2026-12"), "December 2026");
});
