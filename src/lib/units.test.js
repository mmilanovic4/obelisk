import assert from "node:assert/strict";
import { test } from "node:test";

import {
  formatCalories,
  formatMeasurement,
  fromInput,
  roundCanonical,
  toInput,
} from "@/lib/units";

test("converts typed values to canonical units", () => {
  assert.equal(fromInput("weight", "70", "METRIC"), 70);
  assert.equal(fromInput("weight", "72,5", "METRIC"), 72.5);
  assert.equal(fromInput("weight", "155", "IMPERIAL"), 70.3068);
  assert.equal(fromInput("distance", "4", "METRIC"), 4000);
  assert.equal(fromInput("distance", "3.1", "IMPERIAL"), 4988.97);
});

test("distinguishes absent, zero and invalid values", () => {
  assert.equal(fromInput("weight", " ", "METRIC"), null);
  assert.equal(fromInput("weight", "0", "METRIC"), 0);
  assert.equal(fromInput("weight", "abc", "METRIC"), NaN);
  assert.equal(fromInput("weight", "-5", "METRIC"), NaN);
  assert.equal(toInput("weight", null, "METRIC"), "");
  assert.equal(toInput("weight", 0, "IMPERIAL"), "0");
});

test("typed imperial values survive storage and display", () => {
  for (let value = 0.5; value <= 700; value += 0.5) {
    const stored = fromInput("weight", String(value), "IMPERIAL");
    assert.equal(toInput("weight", stored, "IMPERIAL"), String(value));
  }
  for (let value = 1; value <= 3000; value += 1) {
    const text = String(value / 100);
    const stored = fromInput("distance", text, "IMPERIAL");
    assert.equal(toInput("distance", stored, "IMPERIAL"), text);
  }
});

test("saving an untouched field keeps the exact stored value", () => {
  const text = toInput("weight", 70, "IMPERIAL");
  assert.equal(text, "154.32");
  assert.notEqual(fromInput("weight", text, "IMPERIAL"), 70);
  assert.equal(fromInput("weight", text, "IMPERIAL", 70), 70);
});

test("formats measurements", () => {
  assert.equal(formatMeasurement("distance", 4000, "METRIC"), "4 km");
  assert.equal(formatMeasurement("distance", 750, "METRIC"), "750 m");
  assert.equal(formatMeasurement("distance", 5000, "IMPERIAL"), "3.11 mi");
  assert.equal(formatMeasurement("weight", 22.5, "METRIC"), "22.5 kg");
});

test("never shows or stores a small value as zero", () => {
  assert.equal(formatMeasurement("distance", 5, "IMPERIAL"), "0.00311 mi");
  assert.equal(formatMeasurement("distance", 0.4, "METRIC"), "0.4 m");
  assert.equal(toInput("distance", 4, "METRIC"), "0.004");
  assert.equal(toInput("weight", 0.0001, "IMPERIAL"), "0.00022");
  assert.equal(roundCanonical("weight", 1e-7), 0);
  assert.equal(roundCanonical("weight", 1.00005), 1.0001);
  // Validation sees the value as typed and refuses it.
  assert.equal(fromInput("distance", "0.000001", "METRIC"), 0.001);
});

test("groups the digits of large calorie totals", () => {
  assert.equal(formatCalories(0), "0 kcal");
  assert.equal(formatCalories(9999), "9999 kcal");
  assert.equal(formatCalories(1234567), "1\u00a0234\u00a0567 kcal");
});
