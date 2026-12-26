import assert from "node:assert/strict";
import { test } from "node:test";

import { calculateElapsed } from "@/features/fitness/activities/elapsed";
import {
  changeItem,
  moveItem,
  removeItem,
  toActivityInput,
  toFormState,
} from "@/features/fitness/activities/form-state";
import {
  checkSportFields,
  resolveTimes,
  toLocalTime,
  toOtherDate,
} from "@/features/fitness/activities/resolve";
import { importSchema } from "@/features/fitness/activities/schema";

const parse = (activity) =>
  importSchema.parse({
    activities: [{ sport: "treadmill", date: "2026-07-01", ...activity }],
  }).activities[0];

const resolve = (activity) => resolveTimes(parse(activity));
const paths = (activity) => resolve(activity).issues.map((i) => i.path);

test("accepts a date-only activity without inventing anything", () => {
  const { issues, startedAt, endedAt } = resolve({ duration: null });
  assert.deepEqual(
    { issues, startedAt, endedAt },
    { issues: [], startedAt: null, endedAt: null },
  );
  const activity = parse({});
  assert.equal(activity.duration, null);
  assert.equal(activity.timezone, null);
  assert.deepEqual(activity.exercises, []);
});

test("converts local times to UTC instants and back", () => {
  const { startedAt, endedAt } = resolve({
    startTime: "18:30",
    endTime: "19:15:20",
    timezone: "Europe/Belgrade",
  });
  assert.equal(startedAt?.toISOString(), "2026-07-01T16:30:00.000Z");
  assert.equal(endedAt?.toISOString(), "2026-07-01T17:15:20.000Z");
  assert.equal(toLocalTime(startedAt, "Europe/Belgrade"), "18:30");
  assert.equal(toLocalTime(endedAt, "Europe/Belgrade"), "19:15:20");
});

test("an earlier end time falls on the next day", () => {
  const { endedAt } = resolve({ startTime: "23:30", endTime: "00:15", timezone: "UTC" });
  assert.equal(endedAt?.toISOString(), "2026-07-02T00:15:00.000Z");
});

test("requires a timezone only when a time is given", () => {
  assert.deepEqual(paths({ startTime: "18:30" }), ["timezone"]);
  assert.deepEqual(paths({ recordings: [{ device: "watch", startTime: "18:30" }] }), [
    "timezone",
  ]);
});

test("handles daylight saving transitions", () => {
  const timezone = "Europe/Belgrade";
  assert.deepEqual(paths({ date: "2026-03-29", startTime: "02:30", timezone }), [
    "startTime",
  ]);
  assert.equal(
    resolve({
      date: "2026-10-25",
      startTime: "02:30",
      timezone,
    }).startedAt?.toISOString(),
    "2026-10-25T00:30:00.000Z",
  );
});

test("a duration may be shorter than the elapsed time but not longer", () => {
  const times = { startTime: "10:00", endTime: "11:00", timezone: "UTC" };
  assert.deepEqual(paths({ ...times, duration: 2400 }), []);
  assert.deepEqual(paths({ ...times, duration: 3660 }), []);
  assert.deepEqual(paths({ ...times, duration: 3661 }), ["duration"]);
  assert.deepEqual(paths({ ...times, endTime: "10:00" }), ["endTime"]);
});

test("a missing duration is the time between start and end", () => {
  const timezone = "Europe/Belgrade";
  const cases = [
    [4200, { startTime: "18:00", endTime: "19:10" }],
    [2719, { startTime: "23:30:01", endTime: "00:15:20" }],
    [3900, { startTime: "18:00", endTime: "19:10", duration: 3900 }], // With breaks.
    [1800, { duration: 1800 }],
    [1800, { startTime: "18:00", duration: 1800 }],
    [null, { startTime: "18:00" }],
    [null, { endTime: "18:00" }],
    // The clocks go forward, then back, during these nights.
    [3600, { date: "2026-03-29", startTime: "01:30", endTime: "03:30" }],
    [10_800, { date: "2026-10-25", startTime: "01:30", endTime: "03:30" }],
    [25_200, { date: "2026-03-28", startTime: "23:00", endTime: "07:00" }],
    [32_400, { date: "2026-10-24", startTime: "23:00", endTime: "07:00" }],
    [1800, { date: "2026-10-25", startTime: "02:00", endTime: "02:30" }],
    [null, { date: "2026-03-29", startTime: "02:30", endTime: "04:00" }],
  ];
  const now = Temporal.Instant.from("2027-01-01T00:00:00Z");
  for (const [seconds, activity] of cases) {
    const input = parse({ timezone, ...activity });
    assert.equal(resolveTimes(input, now).duration, seconds, JSON.stringify(activity));
    if (!("duration" in activity)) {
      // The form shows what the server is going to save.
      assert.equal(calculateElapsed({ ...input, timezone }), seconds);
    }
  }
});

test("activity and recording durations do not affect each other", () => {
  const { duration, issues } = resolve({
    timezone: "UTC",
    recordings: [
      { device: "watch", startTime: "18:00", endTime: "19:00", duration: 1200 },
    ],
  });
  assert.deepEqual({ duration, issues }, { duration: null, issues: [] });
  const input = parse({
    startTime: "18:00",
    endTime: "19:00",
    timezone: "UTC",
    recordings: [{ device: "watch", startTime: "18:01", endTime: "18:50" }],
  });
  assert.equal(resolveTimes(input).duration, 3600);
  assert.equal(input.recordings[0].duration, null);
});

test("recordings around midnight use the closest day", () => {
  const start = (activity, recording) =>
    resolve({
      startTime: activity,
      timezone: "UTC",
      recordings: [{ device: "watch", startTime: recording }],
    }).recordings[0].startedAt?.toISOString();
  assert.equal(start("00:05", "23:58"), "2026-06-30T23:58:00.000Z");
  assert.equal(start("23:58", "00:05"), "2026-07-02T00:05:00.000Z");
  assert.equal(start("18:00", "18:01"), "2026-07-01T18:01:00.000Z");
});

test("recordings during a long activity stay inside it", () => {
  const start = (activity, recording, timezone = "UTC") => {
    const input = parse({
      timezone,
      ...activity,
      recordings: [{ device: "watch", ...recording }],
    });
    const { issues, recordings } = resolveTimes(input);
    assert.deepEqual(issues, []);
    return [
      (recordings[0].startedAt ?? recordings[0].endedAt)?.toISOString().slice(0, 16),
      toOtherDate(recordings[0], timezone, input.date),
    ];
  };
  const day = { date: "2024-01-01", startTime: "01:00", endTime: "20:00" };
  assert.deepEqual(start(day, { startTime: "19:00" }), ["2024-01-01T19:00", null]);
  assert.deepEqual(start(day, { endTime: "19:00" }), ["2024-01-01T19:00", null]);
  // Without an end time, the duration tells how far the activity reaches.
  assert.deepEqual(
    start(
      { date: "2024-01-01", startTime: "01:00", duration: 68_400 },
      { startTime: "19:00" },
    ),
    ["2024-01-01T19:00", null],
  );
  const night = { date: "2024-01-01", startTime: "20:00", endTime: "10:00" };
  assert.deepEqual(start(night, { startTime: "09:00" }), [
    "2024-01-02T09:00",
    "2024-01-02",
  ]);
  assert.deepEqual(start(night, { startTime: "19:58", endTime: "10:01" }), [
    "2024-01-01T19:58",
    null,
  ]);
  // The clocks go forward at 02:00 during this night.
  assert.deepEqual(
    start(
      { date: "2026-03-28", startTime: "15:00", endTime: "12:00" },
      { startTime: "03:30", endTime: "11:00" },
      "Europe/Belgrade",
    ),
    ["2026-03-29T01:30", "2026-03-29"],
  );
});

test("the future starts at midnight in the activity's timezone", () => {
  const now = Temporal.Instant.from("2026-12-26T10:30:00Z");
  const isAccepted = (date, timezone) =>
    !resolveTimes(parse({ date, timezone }), now).issues.length;
  assert.equal(isAccepted("2026-12-26", "Pacific/Pago_Pago"), false); // Still the 25th.
  assert.equal(isAccepted("2026-12-25", "Pacific/Pago_Pago"), true);
  assert.equal(isAccepted("2026-12-27", "Pacific/Kiritimati"), true); // Already the 27th.
  assert.equal(isAccepted("2026-12-27", null), true);
  assert.equal(isAccepted("2026-12-28", null), false);
});

test("refuses a weight that would be stored as zero", () => {
  const weight = (value) =>
    parse({ exercises: [{ exercise: "row", sets: [{ reps: 1, weight: value }] }] })
      .exercises[0].sets[0].weight;
  assert.throws(() => weight(1e-7));
  assert.throws(() => weight(0.00004));
  assert.equal(weight(0.0001), 0.0001);
  assert.equal(weight(0), 0);
});

test("a recording has an average heart rate only", () => {
  const isAccepted = (recording) =>
    importSchema.safeParse({
      activities: [
        {
          sport: "treadmill",
          date: "2026-07-01",
          recordings: [{ device: "watch", ...recording }],
        },
      ],
    }).success;
  assert.equal(isAccepted({ averageHeartRate: 120 }), true);
  assert.equal(isAccepted({ averageHeartRate: null }), true);
  assert.equal(isAccepted({ averageHeartRate: 19 }), false);
  assert.equal(isAccepted({ averageHeartRate: 261 }), false);
  assert.equal(isAccepted({ minimumHeartRate: 90 }), false);
  assert.equal(isAccepted({ maximumHeartRate: 160 }), false);
});

test("rejects data the sport does not support", () => {
  const check = (usesDistance, usesExercises) =>
    checkSportFields(parse({ distance: 100, exercises: [{ exercise: "barbell-row" }] }), {
      name: "Sport",
      usesDistance,
      usesExercises,
    }).map((i) => i.path);
  assert.deepEqual(check(true, true), []);
  assert.deepEqual(check(false, true), ["distance"]);
  assert.deepEqual(check(true, false), ["exercises"]);
  assert.deepEqual(check(false, false), ["distance", "exercises"]);
});

test("keeps set order and separates absent from zero weight", () => {
  const { exercises } = parse({
    exercises: [
      {
        exercise: "pull-up",
        sets: [{ reps: 8 }, { weight: 0, reps: 7 }, { weight: 2.5, reps: 6 }],
      },
    ],
  });
  assert.deepEqual(exercises[0].sets, [
    { weight: null, reps: 8 },
    { weight: 0, reps: 7 },
    { weight: 2.5, reps: 6 },
  ]);
});

test("rejects unknown fields, wrong types and impossible values", () => {
  const issues = (activity) =>
    importSchema
      .safeParse({
        activities: [{ sport: "treadmill", date: "2026-07-01", ...activity }],
      })
      .error?.issues.map((issue) => issue.path.join(".") || issue.code) ?? [];
  assert.deepEqual(issues({ avgHeartRate: 120 }), ["activities.0"]);
  assert.deepEqual(issues({ duration: "1800" }), ["activities.0.duration"]);
  assert.deepEqual(issues({ duration: 1.5 }), ["activities.0.duration"]);
  assert.deepEqual(issues({ date: "2026-02-30" }), ["activities.0.date"]);
  assert.deepEqual(issues({ sport: "Treadmill" }), ["activities.0.sport"]);
  assert.deepEqual(issues({ timezone: "+02:00" }), ["activities.0.timezone"]);
  assert.deepEqual(
    issues({ exercises: [{ exercise: "row", sets: [{ reps: 8 }, { weight: 20 }] }] }),
    ["activities.0.exercises.0.sets.1.reps"],
  );
});

test("accepts only timezones that the times can be resolved in", () => {
  const parseWith = (timezone) =>
    importSchema.safeParse({
      activities: [{ sport: "treadmill", date: "2026-07-01", timezone }],
    });
  for (const timezone of [
    "Europe/Belgrade",
    "UTC",
    "GMT",
    "US/Eastern",
    "Asia/Kolkata",
  ]) {
    const { data } = parseWith(timezone);
    assert.equal(data?.activities[0].timezone, timezone);
    assert.deepEqual(resolveTimes(data.activities[0]).issues, []);
  }
  for (const timezone of [
    ...["CST", "PST", "IST", "ACT", "Etc/Unknown", "Mars/Olympus", "Europe/Belgrade "],
    ...["+02:00", "", "T00:00Z", "T10:00[UTC]"],
  ]) {
    const { error } = parseWith(timezone);
    assert.deepEqual(
      error?.issues.map((issue) => issue.path.join(".")),
      ["activities.0.timezone"],
      timezone,
    );
  }
});

test("a browser that does not know the timezone shows no duration", () => {
  const times = { date: "2026-07-01", startTime: "10:00", endTime: "11:00" };
  assert.equal(calculateElapsed({ ...times, timezone: "Mars/Olympus" }), null);
  assert.equal(calculateElapsed({ ...times, timezone: "UTC" }), 3600);
});

test("refuses text that would not be stored as it is", () => {
  const paths = (activity) =>
    importSchema
      .safeParse({
        activities: [{ sport: "treadmill", date: "2026-07-01", ...activity }],
      })
      .error?.issues.map((issue) => issue.path.join(".")) ?? [];
  for (const text of ["a\0b", "a\uD800b", "\uDC00"]) {
    assert.deepEqual(paths({ name: text }), ["activities.0.name"]);
    assert.deepEqual(paths({ notes: text }), ["activities.0.notes"]);
    assert.deepEqual(paths({ exercises: [{ exercise: "row", notes: text }] }), [
      "activities.0.exercises.0.notes",
    ]);
  }
  assert.deepEqual(paths({ name: "Šetnja 漢字 👨‍👩‍👧 e\u0301", notes: "a\n\tb" }), []);
});

test("late changes reach the item they were meant for", () => {
  const items = ["a", "b", "c"].map((key) => ({ key, value: 0 }));
  const keys = (list) => list.map((item) => item.key).join("");
  const moved = moveItem(items, "a", 1);
  assert.equal(keys(moved), "bac");
  assert.deepEqual(changeItem(moved, "a", { value: 1 })[1], { key: "a", value: 1 });
  assert.deepEqual(changeItem(items, "b", (item) => ({ value: item.value + 2 }))[1], {
    key: "b",
    value: 2,
  });
  const removed = removeItem(items, "b");
  assert.deepEqual(changeItem(removed, "b", { value: 1 }), removed);
  assert.equal(moveItem(removed, "b", 1), removed);
  assert.equal(moveItem(items, "a", -1), items);
  assert.equal(moveItem(items, "c", 1), items);
});

test("an open form keeps the formats and units it was opened with", () => {
  const opened = {
    dateFormat: "DMY_DOT",
    timeFormat: "H24",
    measurementSystem: "METRIC",
  };
  const changed = {
    dateFormat: "MDY_SLASH",
    timeFormat: "H12",
    measurementSystem: "IMPERIAL",
  };
  const convert = (original, change) => {
    const state = { ...toFormState(original, opened), ...change };
    // What the page would pass on after the preferences changed in another tab.
    const context = { original, preferences: changed, browserTimezone: "UTC" };
    const { input, issues } = toActivityInput(state, context);
    assert.deepEqual(issues, []);
    const [{ sets }] = input.exercises;
    return [input.date, input.startTime, input.distance, sets[0].weight];
  };
  const expected = ["2026-03-04", "18:30", 5000, 20];
  const sets = [{ id: "s", reps: 5, weight: 20 }];
  const activity = {
    sport: { id: "sport" },
    date: "2026-03-04",
    startTime: "18:30",
    endTime: null,
    timezone: "UTC",
    elapsed: null,
    duration: null,
    distance: 5000,
    exercises: [{ id: "e", exercise: { id: "exercise" }, sets }],
    recordings: [],
  };
  assert.deepEqual(convert(activity, {}), expected);

  const typed = {
    date: "04.03.2026",
    startTime: "18:30",
    distance: "5",
    exercises: [{ idExercise: "e", notes: "", sets: [{ weight: "20", reps: "5" }] }],
  };
  assert.deepEqual(convert(null, typed), expected);
});
