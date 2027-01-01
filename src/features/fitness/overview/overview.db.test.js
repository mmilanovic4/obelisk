import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";

import { getConsistency } from "@/features/fitness/overview/consistency";
import { createTestDatabase } from "@/lib/test-database";

let drop = async () => {};
let db;
let activities;
let catalog;
let queries;
let owner;

before(async () => {
  drop = await createTestDatabase();
  ({ db } = await import("@/lib/db"));
  activities = await import("@/features/fitness/activities/service");
  catalog = await import("@/features/fitness/catalog/service");
  queries = await import("@/features/fitness/overview/queries");
});
after(() => drop());

async function addUser() {
  const { id } = await db.user.create({
    data: {
      name: "Test",
      firstName: "Test",
      lastName: "",
      email: `${randomUUID()}@example.com`,
    },
  });
  const addSport = (name) =>
    catalog.saveEntry(id, "sports", null, { name, slug: name.toLowerCase() });
  return {
    id,
    strength: await addSport("Strength"),
    stretching: await addSport("Stretching"),
  };
}

// Every test has its own user, so they do not see each other's data.
beforeEach(async () => {
  owner = await addUser();
});

const input = (date, idSport, duration = null) => ({
  name: null,
  idSport,
  idLocation: null,
  idLabels: [],
  date,
  startTime: null,
  endTime: null,
  timezone: null,
  duration,
  distance: null,
  notes: null,
  exercises: [],
  recordings: [],
});

async function save(date, idSport = owner.strength, idUser = owner.id, duration) {
  const id = randomUUID();
  await activities.saveNewActivity(idUser, id, input(date, idSport, duration));
  return id;
}

/** The total duration of a day on which none was recorded. */
const unknown = { sum: null, known: 0 };

const listDates = async () =>
  (await queries.listActiveDays(owner.id)).map(({ date }) => date);

test("several activities on one date are one active day", async () => {
  await save("2026-12-29", owner.stretching);
  await save("2026-12-28", owner.stretching);
  await save("2026-12-29");
  await save("2026-12-29");

  const days = await queries.listActiveDays(owner.id);
  assert.deepEqual(days, [
    { date: "2026-12-28", count: 1, duration: unknown, sports: ["Stretching"] },
    {
      date: "2026-12-29",
      count: 3,
      duration: unknown,
      sports: ["Strength", "Stretching"],
    },
  ]);
  const { current, month } = getConsistency(
    days.map(({ date }) => date),
    "2026-12-29",
  );
  assert.deepEqual([current.days, month.active], [2, 2]);
});

test("the known durations of a day add up across sports", async () => {
  const add = (date, idSport, duration) => save(date, idSport, owner.id, duration);
  await add("2025-12-31", owner.strength, 1800);
  await add("2026-01-01", owner.strength, 3600);
  await add("2026-01-01", owner.stretching, 2700);
  await add("2026-01-02", owner.strength, 1200);
  await add("2026-01-02", owner.stretching, null);
  await add("2026-01-03", owner.stretching, null);

  const days = await queries.listActiveDays(owner.id);
  assert.deepEqual(
    days.map(({ date, count, duration }) => [date, count, duration]),
    [
      ["2025-12-31", 1, { sum: 1800, known: 1 }],
      ["2026-01-01", 2, { sum: 6300, known: 2 }],
      ["2026-01-02", 2, { sum: 1200, known: 1 }],
      ["2026-01-03", 1, unknown],
    ],
  );
  // A day is active whatever its duration.
  const { current } = getConsistency(
    days.map(({ date }) => date),
    "2026-01-03",
  );
  assert.equal(current.days, 4);
});

test("the durations of recordings are not added", async () => {
  const device = await catalog.saveEntry(owner.id, "devices", null, {
    name: "Watch",
    slug: "watch",
  });
  const recording = {
    idDevice: device,
    startTime: null,
    endTime: null,
    duration: 3000,
    calories: 100,
    averageHeartRate: null,
  };
  for (const [date, duration] of [
    ["2026-12-28", 2700],
    ["2026-12-29", null],
  ]) {
    await activities.saveNewActivity(owner.id, randomUUID(), {
      ...input(date, owner.strength, duration),
      recordings: [recording],
    });
  }
  assert.deepEqual(
    (await queries.listActiveDays(owner.id)).map(({ duration }) => duration),
    [{ sum: 2700, known: 1 }, unknown],
  );
});

test("the totals of sports are of one year, up to today", async () => {
  const add = (date, idSport, duration) => save(date, idSport, owner.id, duration);
  await add("2025-12-31", owner.strength, 600);
  await add("2026-01-01", owner.strength, 3600);
  await add("2026-12-29", owner.strength, null);
  await add("2026-12-30", owner.strength, 900);
  await add("2026-12-31", owner.stretching, 300);
  const other = await addUser();
  await save("2026-06-01", other.strength, other.id, 1200);

  const list = async (year, today) =>
    (await queries.listSportTotals(owner.id, year, today)).map(
      ({ name, count, duration }) => [name, count, duration],
    );
  assert.deepEqual(await list(2026, "2026-12-30"), [
    ["Strength", 3, { sum: 4500, known: 2 }],
  ]);
  assert.deepEqual(await list(2026, "2027-01-01"), [
    ["Strength", 3, { sum: 4500, known: 2 }],
    ["Stretching", 1, { sum: 300, known: 1 }],
  ]);
  assert.deepEqual(await list(2025, "2027-01-01"), [
    ["Strength", 1, { sum: 600, known: 1 }],
  ]);
  assert.deepEqual(await list(2027, "2027-01-01"), []);
});

test("adding, editing and deleting an activity changes the active days", async () => {
  assert.deepEqual(await listDates(), []);
  const id = await save("2026-12-28");
  assert.deepEqual(await listDates(), ["2026-12-28"]);
  await activities.updateActivity(owner.id, id, 1, input("2026-12-20", owner.strength));
  assert.deepEqual(await listDates(), ["2026-12-20"]);
  await activities.removeActivity(owner.id, id, 2);
  assert.deepEqual(await listDates(), []);
});

test("the activities of another user are never included", async () => {
  const other = await addUser();
  await save("2026-12-27", other.strength, other.id);
  await save("2026-12-28", other.strength, other.id);
  assert.deepEqual(await listDates(), []);
  await save("2026-12-28");
  assert.deepEqual(await queries.listActiveDays(owner.id), [
    { date: "2026-12-28", count: 1, duration: unknown, sports: ["Strength"] },
  ]);
});

test("a malformed year in the address is ignored", () => {
  const parse = (year) => queries.overviewSchema.parse({ year }).year;
  assert.equal(parse("2025"), 2025);
  for (const year of [undefined, "", "25", "1800", "20255", "x", ["2025", "2026"]]) {
    assert.equal(parse(year), undefined);
  }
});
