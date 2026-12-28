import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";

import { resolvePeriod } from "@/features/fitness/activities/period";
import { createTestDatabase } from "@/lib/test-database";

let drop = async () => {};
let db;
let activities;
let catalog;
let queries;
let metrics;
let getActivity;
let idUser;
let idSport;
let bench;

before(async () => {
  drop = await createTestDatabase();
  ({ db } = await import("@/lib/db"));
  activities = await import("@/features/fitness/activities/service");
  catalog = await import("@/features/fitness/catalog/service");
  queries = await import("@/features/fitness/exercises/queries");
  metrics = await import("@/features/fitness/exercises/metrics");
  ({ getActivity } = await import("@/features/fitness/activities/queries"));
});
after(() => drop());

const addExercise = (name, owner = idUser) =>
  catalog.saveEntry(owner, "exercises", null, {
    name,
    slug: name.toLowerCase().replaceAll(/\W+/g, "-"),
  });

async function addUser() {
  const { id } = await db.user.create({
    data: {
      name: "Test",
      firstName: "Test",
      lastName: "",
      email: `${randomUUID()}@example.com`,
    },
  });
  const sport = await catalog.saveEntry(id, "sports", null, {
    name: "Strength",
    slug: "strength",
  });
  return { id, sport };
}

// Every test has its own user, so they do not see each other's data.
beforeEach(async () => {
  ({ id: idUser, sport: idSport } = await addUser());
  bench = await addExercise("Bench press");
});

/** Each exercise is [id, sets, notes], and each set is [weight, reps]. */
const input = (date, exercises, values = {}) => ({
  name: null,
  idSport,
  idLocation: null,
  idLabels: [],
  date,
  startTime: null,
  endTime: null,
  timezone: null,
  duration: null,
  distance: null,
  notes: null,
  exercises: exercises.map(([idExercise, sets, notes = null]) => ({
    idExercise,
    notes,
    sets: sets.map(([weight, reps]) => ({ weight, reps })),
  })),
  recordings: [],
  ...values,
});

async function save(...args) {
  const id = randomUUID();
  await activities.saveNewActivity(idUser, id, input(...args));
  return id;
}

const history = (id = bench, filters = {}, owner = idUser) =>
  queries.getExerciseHistory(owner, id, { page: 1, ...filters });
const list = (filters = {}, owner = idUser) =>
  queries.listExercises(owner, { page: 1, ...filters });
const toPairs = (sets) => sets.map(({ weight, reps }) => [weight, reps]);

test("the overview adds up each exercise, the latest first", async () => {
  const pullUp = await addExercise("Pull-up");
  await addExercise("Never performed");
  await save("2026-01-05", [
    [bench, [[100, 5], [100, 6], [null, 8]]],
    [pullUp, [[null, 12]]],
  ]);
  await save("2026-01-07", [[pullUp, [[null, 10], [null, 9]]]]);

  const { exercises, pageCount } = await list();
  assert.equal(pageCount, 1);
  assert.deepEqual(
    exercises.map(({ heaviest, ...item }) => ({
      ...item,
      heaviest: heaviest && toPairs([heaviest])[0],
    })),
    [
      {
        id: pullUp,
        name: "Pull-up",
        lastDate: "2026-01-07",
        sessionCount: 2,
        setCount: 3,
        heaviest: null,
      },
      {
        id: bench,
        name: "Bench press",
        lastDate: "2026-01-05",
        sessionCount: 1,
        setCount: 3,
        heaviest: [100, 6],
      },
    ],
  );
});

test("the overview searches for the literal text and has pages", async () => {
  const exercises = [];
  for (let index = 10; index < 37; index += 1) {
    exercises.push([await addExercise(`Exercise ${index}`), []]);
  }
  await save("2026-01-05", [...exercises, [bench, []]]);

  const [first, second] = [await list(), await list({ page: 2 })];
  assert.deepEqual([first.pageCount, first.exercises.length], [2, 25]);
  // On the same day the names decide.
  assert.equal(first.exercises[0].name, "Bench press");
  assert.deepEqual(
    second.exercises.map(({ name }) => name),
    ["Exercise 34", "Exercise 35", "Exercise 36"],
  );
  const names = async (q) => (await list({ q })).exercises.map(({ name }) => name);
  assert.deepEqual(await names("BENCH"), ["Bench press"]);
  assert.deepEqual(await names("%"), []);
});

test("an activity is one session, even with the exercise twice", async () => {
  const id = await save(
    "2026-01-05",
    [
      [bench, [[60, 10], [100, 5]], "Paused"],
      [await addExercise("Row"), [[200, 1]]],
      [bench, [[80, 8]]],
    ],
    { name: "Push day" },
  );
  const { sessions, latest, totals } = await history();
  assert.equal(sessions.length, 1);
  assert.deepEqual(latest, sessions);
  const [{ entries, ...session }] = sessions;
  assert.deepEqual([session.id, session.name, session.date], [id, "Push day", "2026-01-05"]);
  assert.deepEqual(toPairs(session.sets), [[60, 10], [100, 5], [80, 8]]);
  assert.deepEqual(
    entries.map(({ notes, sets }) => [notes, sets.length]),
    [["Paused", 2], [null, 1]],
  );
  assert.deepEqual(totals, { sets: 3, weighted: 3, reps: 23, volume: 1740 });
});

test("sessions of one day are in the order of their start", async () => {
  const at = (startTime) => ({ startTime, timezone: "UTC", name: startTime });
  await save("2026-01-05", [[bench, [[100, 5]]]], at("18:00"));
  await save("2026-01-05", [[bench, [[100, 5]]]], at("08:00"));
  await save("2026-01-04", [[bench, [[90, 5]]]], { name: "Before" });
  const { sessions, latest, records } = await history();
  const names = (items) => items.map(({ name }) => name);
  assert.deepEqual(names(sessions), ["Before", "08:00", "18:00"]);
  assert.deepEqual(names(latest), ["18:00", "08:00", "Before"]);
  // Both lifted the same, so the record stays with the earlier one.
  assert.equal(records.heaviest.session.name, "08:00");
});

test("a period limits the history, but not the records", async () => {
  await save("2024-12-31", [[bench, [[120, 3]]]]);
  await save("2025-01-01", [[bench, [[80, 10]]]]);
  await save("2025-12-31", [[bench, [[90, 5]]]]);
  const now = Temporal.Instant.from("2025-06-15T12:00:00Z");
  const { sessions, records, totals } = await history(
    bench,
    resolvePeriod("year", "UTC", now),
  );
  assert.deepEqual(
    sessions.map(({ date }) => date),
    ["2025-01-01", "2025-12-31"],
  );
  assert.equal(totals.volume, 1250);
  assert.equal(records.heaviest.best.weight, 120);
  assert.equal(records.heaviest.session.date, "2024-12-31");

  const empty = await history(bench, resolvePeriod("month", "UTC", now));
  assert.deepEqual([empty.hasHistory, empty.sessions, empty.pageCount], [true, [], 1]);
  assert.deepEqual(empty.records, records);
});

test("a long history has pages, and its totals cover all of them", async () => {
  const day = (index) => new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10);
  for (let index = 0; index < 26; index += 1) {
    await save(day(index), [[bench, [[50, 2]]]]);
  }
  const { latest, pageCount, sessions, totals } = await history(bench, { page: 2 });
  assert.deepEqual([pageCount, sessions.length, totals.volume], [2, 26, 2600]);
  assert.deepEqual(
    latest.map(({ date }) => date),
    ["2026-01-01"],
  );
});

test("bodyweight sets have repetitions, but no weight", async () => {
  const pullUp = await addExercise("Pull-up");
  await save("2026-01-05", [[pullUp, [[null, 12], [null, 10]]]]);
  const { records, totals } = await history(pullUp);
  assert.deepEqual(totals, { sets: 2, weighted: 0, reps: 22, volume: null });
  assert.deepEqual([records.heaviest, records.estimate, records.volume], [null, null, null]);
  assert.equal(records.reps.best.reps, 12);
});

test("an exercise without activities has an empty history", async () => {
  const { exercise, hasHistory, sessions, records } = await history();
  assert.deepEqual(exercise, { id: bench, name: "Bench press" });
  assert.deepEqual([hasHistory, sessions], [false, []]);
  assert.ok(Object.values(records).every((record) => record === null));
  assert.deepEqual((await list()).exercises, []);
});

test("another user's exercise and activities stay hidden", async () => {
  await save("2026-01-05", [[bench, [[100, 5]]]]);
  const { id: other } = await addUser();
  const own = await addExercise("Bench press", other);

  assert.equal(await history(bench, {}, other), null);
  assert.equal(await history(own), null);
  assert.equal((await history(own, {}, other)).hasHistory, false);
  assert.deepEqual((await list({}, other)).exercises, []);
  assert.equal(await history("not-an-id"), null);
  assert.equal(await history(randomUUID()), null);
});

test("records follow the edits and deletions of activities", async () => {
  await save("2026-01-05", [[bench, [[100, 5]]]]);
  const id = await save("2026-01-07", [[bench, [[150, 5]]]]);
  const heaviest = async () => (await history()).records.heaviest.best.weight;
  assert.equal(await heaviest(), 150);

  // The weight was a typing error.
  const corrected = input("2026-01-07", [[bench, [[105, 5]]]]);
  await activities.updateActivity(idUser, id, 1, corrected);
  assert.equal(await heaviest(), 105);
  assert.deepEqual(toPairs([(await list()).exercises[0].heaviest]), [[105, 5]]);

  await activities.removeActivity(idUser, id, 2);
  const { records, sessions } = await history();
  assert.deepEqual([records.heaviest.best.weight, sessions.length], [100, 1]);
  const [{ lastDate, sessionCount }] = (await list()).exercises;
  assert.deepEqual([lastDate, sessionCount], ["2026-01-05", 1]);
});

test("the totals of an activity match its history and follow edits", async () => {
  const pullUp = await addExercise("Pull-up");
  const exercises = [
    [bench, [[100, 5], [80.5, 10]]],
    [pullUp, [[null, 12]]],
  ];
  const id = await save("2026-01-05", exercises);
  const totals = async () => metrics.getActivityTotals(await getActivity(idUser, id));
  assert.deepEqual(await totals(), {
    exercises: 2,
    sets: 3,
    weighted: 2,
    reps: 27,
    volume: 1305,
  });
  assert.equal((await history()).totals.volume, 1305);

  await activities.updateActivity(idUser, id, 1, input("2026-01-05", exercises.slice(1)));
  assert.deepEqual(await totals(), {
    exercises: 1,
    sets: 1,
    weighted: 0,
    reps: 12,
    volume: null,
  });
});

test("an activity of a sport without exercises has no totals", async () => {
  const running = await catalog.saveEntry(idUser, "sports", null, {
    name: "Running",
    slug: "running",
    usesExercises: false,
  });
  const id = await save("2026-01-05", [], { idSport: running, distance: 5000 });
  assert.equal(metrics.getActivityTotals(await getActivity(idUser, id)), null);
});
