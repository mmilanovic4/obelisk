import { compareCurrencies } from "@/features/finances/currencies";
import { addAmounts, subtractAmounts } from "@/features/finances/money";

/**
 * Adds up `rows` with a `type`, `isRefund`, `amount` and the `count` of transactions in
 * them, which must all be of one currency.
 *
 * - `spending` is what was spent after refunds,
 * - `net` is the income without the spending.
 */
export function getTotals(rows) {
  const add = (items) => addAmounts(...items.map((row) => row.amount));
  const income = add(rows.filter((row) => row.type === "INCOME"));
  const expenses = add(rows.filter((row) => row.type === "EXPENSE" && !row.isRefund));
  const refunds = add(rows.filter((row) => row.isRefund));
  const spending = subtractAmounts(expenses, refunds);
  return {
    income,
    refunds,
    spending,
    net: subtractAmounts(income, spending),
    count: rows.reduce((sum, row) => sum + row.count, 0),
  };
}

/** The totals of each currency on its own. Different currencies are never added. */
export const getTotalsByCurrency = (rows) =>
  [...Map.groupBy(rows, (row) => row.currency)]
    .toSorted(([a], [b]) => compareCurrencies(a, b))
    .map(([currency, items]) => ({ currency, ...getTotals(items) }));
