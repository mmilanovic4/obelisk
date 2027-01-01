import assert from "node:assert/strict";
import { test } from "node:test";

import { hasEarlierRecords, resolveMonths } from "@/features/finances/overview/months";
import {
  chooseCurrency,
  getRangeTotals,
  getSpendingByCategory,
  getTrend,
  rankCategories,
  rankChanges,
  rankMerchants,
} from "@/features/finances/overview/summary";

const FIRST = "2024-05-03";

test("a month that is not over is compared with the same days", () => {
  const months = resolveMonths(undefined, "2026-12-15", FIRST);
  assert.equal(months.month, "2026-12");
  assert.deepEqual([months.from, months.to], ["2026-12-01", "2026-12-31"]);
  assert.deepEqual([months.previous, months.next], ["2026-11", null]);
  assert.deepEqual(months.comparison, {
    month: "2026-11",
    isPartial: true,
    from: "2026-11-01",
    to: "2026-11-15",
  });
});

test("the last day of a month completes it, and shorter months end earlier", () => {
  const comparison = (today) => resolveMonths(undefined, today, FIRST).comparison;
  assert.deepEqual(comparison("2026-11-30"), {
    month: "2026-10",
    isPartial: false,
    from: "2026-10-01",
    to: "2026-10-31",
  });
  assert.equal(comparison("2026-03-30").to, "2026-02-28");
  assert.equal(comparison("2028-03-30").to, "2028-02-29");
  assert.equal(comparison("2026-01-10").to, "2025-12-10");
});

test("a finished month is compared with the whole previous one", () => {
  const months = resolveMonths("2026-10", "2026-12-15", FIRST);
  assert.equal(months.isCurrent, false);
  assert.equal(months.next, "2026-11");
  assert.equal(months.comparison.isPartial, false);
  assert.equal(months.comparison.to, "2026-09-30");
});

test("a future month shows the current one", () => {
  assert.equal(resolveMonths("2027-01", "2026-12-15", FIRST).month, "2026-12");
});

test("the trend and the navigation start with the first transaction", () => {
  const all = resolveMonths(undefined, "2026-12-15", FIRST).trend;
  assert.deepEqual([all.length, all[0], all.at(-1)], [12, "2026-01", "2026-12"]);
  const some = resolveMonths(undefined, "2026-12-15", "2026-11-20");
  assert.deepEqual(some.trend, ["2026-11", "2026-12"]);
  assert.equal(resolveMonths("2026-11", "2026-12-15", "2026-11-20").previous, null);
  const none = resolveMonths(undefined, "2026-12-15", null);
  assert.deepEqual([none.trend, none.previous], [[], null]);
});

test("the month of the first transaction is never compared with", () => {
  const { comparison } = resolveMonths("2026-11", "2026-12-15", FIRST);
  // Whatever the day, because the first one could be missing its beginning as well.
  for (const firstDate of ["2026-10-01", "2026-10-07", "2026-10-31", "2026-11-01", null]) {
    assert.equal(hasEarlierRecords(comparison, firstDate), false, String(firstDate));
  }
  for (const firstDate of ["2026-09-30", "2026-09-01", "2020-01-01"]) {
    assert.equal(hasEarlierRecords(comparison, firstDate), true, firstDate);
  }
  const january = resolveMonths("2027-01", "2027-01-15", FIRST).comparison;
  assert.equal(hasEarlierRecords(january, "2026-12-01"), false);
  assert.equal(hasEarlierRecords(january, "2026-11-30"), true);
});

const sum = (idCategory, amount, isRefund = false) => ({
  idCategory,
  type: "EXPENSE",
  isRefund,
  amount,
  count: 1,
});

test("categories are ranked by their spending after refunds", () => {
  const spending = getSpendingByCategory([
    sum("a", "100.00"),
    sum("b", "400.00"),
    sum("b", "100.00", true),
    sum("c", "10.00"),
    sum("c", "50.00", true),
  ]);
  assert.deepEqual(rankCategories(spending), [
    { idCategory: "b", amount: "300.00", share: 0.75, length: 1 },
    { idCategory: "a", amount: "100.00", share: 0.25, length: 1 / 3 },
    { idCategory: "c", amount: "-40.00", share: null, length: 0 },
  ]);
  assert.deepEqual(rankCategories(new Map()), []);
  const onlyRefund = rankCategories(getSpendingByCategory([sum("a", "5.00", true)]));
  assert.deepEqual(onlyRefund, [
    { idCategory: "a", amount: "-5.00", share: null, length: 0 },
  ]);
});

test("the largest changes come first, in either direction", () => {
  const current = new Map([
    ["same", "5.00"],
    ["more", "30.00"],
    ["new", "10.00"],
  ]);
  const previous = new Map([
    ["same", "5.00"],
    ["more", "25.00"],
    ["gone", "90.00"],
  ]);
  assert.deepEqual(rankChanges(current, previous), [
    { idCategory: "gone", amount: "0.00", before: "90.00", change: "-90.00" },
    { idCategory: "new", amount: "10.00", before: "0.00", change: "10.00" },
    { idCategory: "more", amount: "30.00", before: "25.00", change: "5.00" },
  ]);
});

test("merchants are counted whatever their capital letters", () => {
  const purchase = (merchant, amount) => ({ merchant, amount });
  assert.deepEqual(
    rankMerchants([
      purchase("Example Store", "1.10"),
      purchase("Café", "9.00"),
      purchase("EXAMPLE  store", "2.20"),
      purchase("Cafe\u0301", "9.00"), // The same letter as two characters.
      purchase("Twice", "500.00"),
      purchase("example store", "3.30"),
      purchase(null, "1.00"),
      purchase("CAFÉ", "9.00"),
      purchase("example store", "0.10"),
      purchase(null, "1.00"),
      purchase("Twice", "500.00"),
      purchase(null, "1.00"),
    ]),
    [
      { name: "Example Store", count: 4, amount: "6.70" },
      { name: "Café", count: 3, amount: "27.00" },
    ],
  );
  const twice = [purchase("Twice", "500.00"), purchase("Twice", "500.00")];
  assert.deepEqual(rankMerchants(twice), []);
});

test("a month without transactions is unknown, not zero", () => {
  const day = (date, type, amount, isRefund = false) => ({
    date,
    type,
    amount,
    isRefund,
    count: 1,
  });
  const days = [
    day("2026-10-31", "EXPENSE", "10.00"),
    day("2026-12-01", "INCOME", "50.00"),
    day("2026-12-31", "EXPENSE", "20.00", true),
  ];
  const trend = getTrend(["2026-10", "2026-11", "2026-12"], days);
  assert.deepEqual(
    trend.map(({ totals }) => totals && [totals.income, totals.spending, totals.net]),
    [["0.00", "10.00", "-10.00"], null, ["50.00", "-20.00", "70.00"]],
  );
  const range = { from: "2026-12-01", to: "2026-12-30" };
  assert.equal(getRangeTotals(days, range).net, "50.00");
  assert.equal(getRangeTotals(days, { from: "2026-11-01", to: "2026-11-30" }), null);
});

test("the currency is the chosen one or the most used one of the month", () => {
  const totals = [
    { currency: "RSD", count: 2 },
    { currency: "EUR", count: 7 },
  ];
  const used = ["RSD", "EUR"];
  assert.equal(chooseCurrency(undefined, used, totals), "EUR");
  assert.equal(chooseCurrency("RSD", used, totals), "RSD");
  assert.equal(chooseCurrency("USD", used, totals), "EUR");
  assert.equal(chooseCurrency(undefined, used, []), "RSD");
  assert.equal(chooseCurrency(undefined, [], []), undefined);
});
