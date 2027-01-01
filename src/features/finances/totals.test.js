import assert from "node:assert/strict";
import { test } from "node:test";

import { getTotals, getTotalsByCurrency } from "@/features/finances/totals";

const row = (type, amount, { isRefund = false, currency = "RSD", count = 1 } = {}) => ({
  type,
  amount,
  isRefund,
  currency,
  count,
});

test("refunds reduce spending and are never income", () => {
  const totals = getTotals([
    row("INCOME", "1000.00"),
    row("EXPENSE", "300.10", { count: 3 }),
    row("EXPENSE", "100.20", { isRefund: true }),
  ]);
  assert.deepEqual(totals, {
    income: "1000.00",
    refunds: "100.20",
    spending: "199.90",
    net: "800.10",
    count: 5,
  });
});

test("refunds can be more than the expenses of a period", () => {
  const { income, spending, net } = getTotals([
    row("EXPENSE", "10.00"),
    row("EXPENSE", "50.00", { isRefund: true }),
  ]);
  assert.deepEqual([income, spending, net], ["0.00", "-40.00", "40.00"]);
});

test("currencies are never added together", () => {
  const totals = getTotalsByCurrency([
    row("EXPENSE", "5.00", { currency: "USD" }),
    row("INCOME", "20.00", { currency: "EUR" }),
    row("EXPENSE", "100.00"),
    row("EXPENSE", "3.00", { currency: "EUR" }),
  ]);
  assert.deepEqual(
    totals.map(({ currency, net }) => [currency, net]),
    [
      ["RSD", "-100.00"],
      ["EUR", "17.00"],
      ["USD", "-5.00"],
    ],
  );
  assert.deepEqual(getTotalsByCurrency([]), []);
});
