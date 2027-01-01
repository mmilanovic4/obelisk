import assert from "node:assert/strict";
import { test } from "node:test";

import { MAX_IMPORT_REFERENCES } from "@/features/fitness/import/config";
import { findDuplicates, mayBeDuplicate } from "@/features/fitness/import/duplicates";
import { collectReferences, parseImport } from "@/features/fitness/import/parse";
import { isImportTooLarge } from "@/lib/import-limits";

const example = {
  activities: [
    {
      sport: "strength-training",
      name: "Push",
      date: "2026-12-20",
      exercises: [
        {
          exercise: "barbell-bench-press",
          sets: [
            { weight: 70, reps: 8 },
            { weight: 70, reps: 6 },
          ],
        },
      ],
    },
    {
      sport: "treadmill",
      date: "2026-12-20",
      duration: 1800,
      distance: 4000,
      recordings: [{ device: "suunto-race-s", duration: 1800, averageHeartRate: 145 }],
    },
  ],
};

const issues = (json) => {
  const result = parseImport(typeof json === "string" ? json : JSON.stringify(json));
  return result.ok ? [] : result.issues.map((issue) => issue.path);
};

test("accepts the documented example and collects its references", () => {
  const result = parseImport(JSON.stringify(example));
  assert.ok(result.ok);
  assert.deepEqual(collectReferences(result.activities), {
    sports: ["strength-training", "treadmill"],
    exercises: ["barbell-bench-press"],
    locations: [],
    devices: ["suunto-race-s"],
    labels: [],
  });
});

test("labels are optional slugs, each of them one reference", () => {
  const parse = (labels) =>
    parseImport(
      JSON.stringify({
        activities: [
          { ...example.activities[1], labels },
          { ...example.activities[1], labels: ["pain"] },
        ],
      }),
    );
  for (const labels of [undefined, null, []]) {
    const { ok, activities } = parse(labels);
    assert.ok(ok);
    assert.deepEqual(activities[0].labels, []);
  }
  const { activities } = parse(["poor-sleep", "pain", "pain"]);
  assert.deepEqual(collectReferences(activities).labels, ["poor-sleep", "pain"]);

  const paths = (labels) => parse(labels).issues.map((issue) => issue.path);
  assert.deepEqual(paths(["pain", "Poor sleep"]), [
    "Activity 1 (treadmill) › Label 2 (Poor sleep)",
  ]);
  assert.deepEqual(paths("pain"), ["Activity 1 (treadmill) › labels"]);
  assert.deepEqual(paths(Array(21).fill("pain")), ["Activity 1 (treadmill) › labels"]);
});

test("points errors at the exact activity, exercise and set", () => {
  const broken = structuredClone(example);
  broken.activities[0].exercises[0].sets[1].reps = 0;
  broken.activities[1].recordings[0].averageHeartRate = 900;
  assert.deepEqual(issues(broken), [
    "Activity 1 (Push) › Exercise 1 (barbell-bench-press) › Set 2 › reps",
    "Activity 2 (treadmill) › Recording 1 (suunto-race-s) › averageHeartRate",
  ]);
});

test("rejects malformed JSON and unexpected shapes", () => {
  assert.deepEqual(issues("{"), [""]);
  assert.deepEqual(issues("null"), [""]);
  assert.deepEqual(issues([]), [""]);
  assert.deepEqual(issues({ activities: [] }), ["activities"]);
  assert.deepEqual(issues({ ...example, schemaVersion: 1 }), [""]);
});

test("warns about duplicates only when nothing contradicts it", () => {
  const base = {
    date: "2026-12-20",
    sport: "strength-training",
    name: null,
    startTime: null,
    duration: null,
    distance: null,
    exercises: [],
  };
  const check = (a, b) => mayBeDuplicate({ ...base, ...a }, { ...base, ...b });
  assert.equal(check({}, {}), true);
  assert.equal(check({ name: "Push" }, { name: "push" }), true);
  assert.equal(check({ name: "Push" }, {}), true);
  assert.equal(check({ name: "Push" }, { name: "Pull" }), false);
  assert.equal(check({ startTime: "08:00" }, { startTime: "18:00" }), false);
  assert.equal(check({ startTime: "08:00" }, { startTime: "08:00:00" }), true);
  assert.equal(check({ startTime: "08:00" }, { startTime: "08:00:01" }), false);
  assert.equal(check({ duration: 1800 }, { duration: 2400 }), false);
  assert.equal(check({ exercises: ["a"] }, { exercises: ["b"] }), false);
  assert.equal(check({}, { date: "2026-12-21" }), false);
  assert.equal(check({}, { sport: "stretching" }), false);
});

test("compares duplicates by the entries the user chose", () => {
  const result = parseImport(
    JSON.stringify({
      activities: [
        { sport: "jog", date: "2026-12-20", exercises: [{ exercise: "bench" }] },
        {
          sport: "running",
          date: "2026-12-20",
          exercises: [{ exercise: "bench-press" }],
        },
      ],
    }),
  );
  assert.ok(result.ok);
  const saved = {
    date: "2026-12-20",
    sport: "id-running",
    exercises: ["id-bench"],
    name: null,
    startTime: null,
    duration: null,
    distance: null,
  };
  const find = (saved, ids) =>
    findDuplicates(result.activities, saved, (_, slug) => ids[slug] ?? `new:${slug}`);
  const known = { running: "id-running", "bench-press": "id-bench" };
  assert.deepEqual(find([saved], known), [null, "saved"]);
  const mapped = { ...known, jog: "id-running", bench: "id-bench" };
  assert.deepEqual(find([saved], mapped), ["saved", "saved"]);
  assert.deepEqual(find([], mapped), [null, "import"]);
});

test("limits the size in bytes and the number of references", () => {
  assert.equal(isImportTooLarge("a".repeat(500_000)), false);
  assert.equal(isImportTooLarge("漢".repeat(200_000)), true);
  const exercises = (count) => ({
    activities: Array.from({ length: 11 }, (_, i) => ({
      sport: "strength-training",
      date: "2026-12-20",
      exercises: Array.from({ length: 100 }, (_, j) => ({
        exercise: `exercise-${(i * 100 + j) % count}`,
      })),
    })),
  });
  assert.deepEqual(issues(exercises(MAX_IMPORT_REFERENCES - 1)), []);
  assert.deepEqual(issues(exercises(MAX_IMPORT_REFERENCES)), [""]);
});
