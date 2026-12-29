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

const input = (date, idSport) => ({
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
  exercises: [],
  recordings: [],
});

async function save(date, idSport = owner.strength, idUser = owner.id) {
  const id = randomUUID();
  await activities.saveNewActivity(idUser, id, input(date, idSport));
  return id;
}

const listDates = async () =>
  (await queries.listActiveDays(owner.id)).map(({ date }) => date);

test("several activities on one date are one active day", async () => {
  await save("2026-12-29", owner.stretching);
  await save("2026-12-28", owner.stretching);
  await save("2026-12-29");
  await save("2026-12-29");

  const days = await queries.listActiveDays(owner.id);
  assert.deepEqual(days, [
    { date: "2026-12-28", count: 1, sports: ["Stretching"] },
    { date: "2026-12-29", count: 3, sports: ["Strength", "Stretching"] },
  ]);
  const { current, month } = getConsistency(
    days.map(({ date }) => date),
    "2026-12-29",
  );
  assert.deepEqual([current.days, month.active], [2, 2]);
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
    { date: "2026-12-28", count: 1, sports: ["Strength"] },
  ]);
});

test("a malformed year in the address is ignored", () => {
  const parse = (year) => queries.overviewSchema.parse({ year }).year;
  assert.equal(parse("2025"), 2025);
  for (const year of [undefined, "", "25", "1800", "20255", "x", ["2025", "2026"]]) {
    assert.equal(parse(year), undefined);
  }
});
