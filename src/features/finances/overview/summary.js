import { merchantKey } from "@/features/finances/merchant";
import {
  absolute,
  addAmounts,
  compareAmounts,
  subtractAmounts,
  toRatio,
  ZERO,
} from "@/features/finances/money";
import { getTotals } from "@/features/finances/totals";

/* Every function here gets amounts of a single currency. */

/** How many entries the short lists have at most. */
export const LIST_LENGTH = 5;

/** From how many expenses in a month a merchant counts as frequent. */
const FREQUENT_COUNT = 3;

/** What was spent in each category after refunds, by its id. */
export function getSpendingByCategory(rows) {
  const groups = Map.groupBy(
    rows.filter(({ type }) => type === "EXPENSE"),
    ({ idCategory }) => idCategory,
  );
  return new Map([...groups].map(([id, items]) => [id, getTotals(items).spending]));
}

/**
 * The categories by their spending, the largest first. Where refunds were more than the
 * expenses, there is no share, and the others share the rest. `length` is that of the bar,
 * in relation to the largest category.
 */
export function rankCategories(spending) {
  const ranked = [...spending].toSorted((a, b) => compareAmounts(b[1], a[1]));
  const positive = ranked.map(([, amount]) => amount).filter((a) => compareAmounts(a, ZERO) > 0);
  const total = addAmounts(...positive);
  return ranked.map(([idCategory, amount]) => {
    const hasShare = compareAmounts(amount, ZERO) > 0;
    return {
      idCategory,
      amount,
      share: hasShare ? toRatio(amount, total) : null,
      length: hasShare ? toRatio(amount, positive[0]) : 0,
    };
  });
}

/** The categories whose spending changed the most, in either direction. */
export function rankChanges(current, previous) {
  return [...new Set([...current.keys(), ...previous.keys()])]
    .map((idCategory) => {
      const amount = current.get(idCategory) ?? ZERO;
      const before = previous.get(idCategory) ?? ZERO;
      return { idCategory, amount, before, change: subtractAmounts(amount, before) };
    })
    .filter(({ change }) => change !== ZERO)
    .toSorted((a, b) => compareAmounts(absolute(b.change), absolute(a.change)))
    .slice(0, LIST_LENGTH);
}

/**
 * The merchants with the most purchases, at least `FREQUENT_COUNT`. `expenses` are the latest first and
 * have no refunds, because a refund is not another purchase.
 */
export function rankMerchants(expenses) {
  const groups = Map.groupBy(expenses, ({ merchant }) => merchantKey(merchant));
  groups.delete(null);
  return [...groups.values()]
    .map((items) => ({
      name: items[0].merchant, // As it was written the last time.
      count: items.length,
      amount: addAmounts(...items.map(({ amount }) => amount)),
    }))
    .filter(({ count }) => count >= FREQUENT_COUNT)
    .toSorted((a, b) => b.count - a.count || compareAmounts(b.amount, a.amount))
    .slice(0, LIST_LENGTH);
}

/** The totals of each month, or null for a month without transactions. */
export function getTrend(months, days) {
  const byMonth = Map.groupBy(days, ({ date }) => date.slice(0, 7));
  return months.map((month) => ({
    month,
    totals: byMonth.has(month) ? getTotals(byMonth.get(month)) : null,
  }));
}

/** The totals between two dates, or null if there are no transactions. */
export function getRangeTotals(days, { from, to }) {
  const rows = days.filter(({ date }) => date >= from && date <= to);
  return rows.length ? getTotals(rows) : null;
}

/** The currency to show: the chosen one, else the one with the most transactions. */
export function chooseCurrency(chosen, used, totals) {
  if (used.includes(chosen)) return chosen;
  const [most] = totals.toSorted((a, b) => b.count - a.count);
  return most?.currency ?? used[0];
}

