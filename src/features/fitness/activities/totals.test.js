import assert from "node:assert/strict";
import { test } from "node:test";

import {
  getActivityCalories,
  getDayTotals,
  paginateDays,
} from "@/features/fitness/activities/totals";

const calories = (...items) =>
  getActivityCalories(items.map(([idDevice, value]) => ({ idDevice, calories: value })));

test("devices are alternatives, but the parts of one device add up", () => {
  assert.equal(calories(["watch", 300], ["strap", 320]), 320);
  assert.equal(calories(["watch", 200], ["strap", 320], ["watch", 150]), 350);
  assert.equal(calories(["watch", 200], ["watch", null]), 200);
});

test("unknown calories are not zero", () => {
  assert.equal(calories(), null);
  assert.equal(calories(["watch", null]), null);
  assert.equal(calories(["watch", null], ["strap", 0]), 0);
});

test("a day adds up what was recorded", () => {
  const activity = { duration: null, distance: null, calories: null };
  assert.deepEqual(getDayTotals([activity]), activity);
  assert.deepEqual(
    getDayTotals([
      { duration: 60, distance: 0.1, calories: 0 },
      { ...activity, distance: 0.2 },
    ]),
    { duration: 60, distance: 0.3, calories: 0 },
  );
});

test("pages consist of whole days", () => {
  const paginate = (...counts) =>
    paginateDays(
      counts.map((count, index) => ({ date: index, count })),
      10,
    );
  assert.deepEqual(paginate(), []);
  assert.deepEqual(paginate(4, 6, 1), [[0, 1], [2]]);
  assert.deepEqual(paginate(4, 7, 3), [[0], [1, 2]]);
  assert.deepEqual(paginate(25, 1, 1), [[0], [1, 2]]);
});
