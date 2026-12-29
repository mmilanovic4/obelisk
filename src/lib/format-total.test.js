import assert from "node:assert/strict";
import { test } from "node:test";

import {
  formatCount,
  formatDays,
  formatTotalCalories,
  formatTotalDistance,
  formatTotalDuration,
  formatTotalWeight,
} from "@/lib/format-total";

test("total durations have no seconds and no zero units", () => {
  assert.equal(formatTotalDuration(37500), "10h 25m");
  assert.equal(formatTotalDuration(37559), "10h 25m");
  assert.equal(formatTotalDuration(3600), "1h");
  assert.equal(formatTotalDuration(3659), "1h");
  assert.equal(formatTotalDuration(2700), "45m");
  assert.equal(formatTotalDuration(3599), "59m");
  assert.equal(formatTotalDuration(60), "1m");
  assert.equal(formatTotalDuration(4_500_000), "1,250h");
});

test("a total duration below one minute is not zero", () => {
  assert.equal(formatTotalDuration(59), "<1m");
  assert.equal(formatTotalDuration(1), "<1m");
  assert.equal(formatTotalDuration(0), "0m");
});

test("only one day is singular", () => {
  assert.deepEqual([0, 1, 2, 1000].map(formatDays), [
    "0 days",
    "1 day",
    "2 days",
    "1,000 days",
  ]);
});

test("groups the digits of counts and calories", () => {
  assert.equal(formatCount(0), "0");
  assert.equal(formatCount(999), "999");
  assert.equal(formatCount(1250), "1,250");
  assert.equal(formatTotalCalories(0), "0 kcal");
  assert.equal(formatTotalCalories(4972), "4,972 kcal");
  assert.equal(formatTotalCalories(1234567), "1,234,567 kcal");
});

test("total distances have up to two decimals in the user's unit", () => {
  assert.equal(formatTotalDistance(8090, "METRIC"), "8.09 km");
  assert.equal(formatTotalDistance(8085, "METRIC"), "8.09 km");
  assert.equal(formatTotalDistance(12500, "METRIC"), "12.5 km");
  assert.equal(formatTotalDistance(1_250_000, "METRIC"), "1,250 km");
  assert.equal(formatTotalDistance(750, "METRIC"), "0.75 km");
  assert.equal(formatTotalDistance(5000, "IMPERIAL"), "3.11 mi");
  assert.equal(formatTotalDistance(2_011_680, "IMPERIAL"), "1,250 mi");
});

test("a very short total distance is not zero", () => {
  assert.equal(formatTotalDistance(0, "METRIC"), "0 km");
  assert.equal(formatTotalDistance(4, "METRIC"), "<0.01 km");
  assert.equal(formatTotalDistance(5, "METRIC"), "0.01 km");
  assert.equal(formatTotalDistance(5, "IMPERIAL"), "<0.01 mi");
});

test("total weights follow the measurement system", () => {
  assert.equal(formatTotalWeight(12500, "METRIC"), "12,500 kg");
  assert.equal(formatTotalWeight(12500, "IMPERIAL"), "27,557.78 lb");
  assert.equal(formatTotalWeight(0, "METRIC"), "0 kg");
  assert.equal(formatTotalWeight(0.001, "METRIC"), "<0.01 kg");
});
