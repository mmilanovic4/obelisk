import "server-only";

import { z } from "zod";

import { compareCurrencies } from "@/features/finances/currencies";
import { LIST_LENGTH } from "@/features/finances/overview/summary";
import { getTotalsByCurrency } from "@/features/finances/totals";
import { currencyParam, toTransaction } from "@/features/finances/transactions/queries";
import { toIsoDate } from "@/lib/datetime";
import { db } from "@/lib/db";
import { monthParam } from "@/lib/url-params";

export const overviewSchema = z.object({ month: monthParam, currency: currencyParam });

const between = ({ from, to }) => ({ gte: new Date(from), lte: new Date(to) });

const toRow = ({ _sum, _count, date, ...group }) => ({
  ...group,
  ...(date && { date: toIsoDate(date) }),
  amount: _sum.amount.toFixed(2),
  count: _count._all,
});

const sums = { _sum: { amount: true }, _count: { _all: true } };

/** The currencies that were ever used, and the date of the first transaction. */
export async function getHistory(idUser) {
  const groups = await db.financeTransaction.groupBy({
    by: ["currency"],
    where: { idUser },
    _min: { date: true },
  });
  const dates = groups.map(({ _min }) => toIsoDate(_min.date)).toSorted();
  return {
    currencies: groups.map(({ currency }) => currency).toSorted(compareCurrencies),
    firstDate: dates[0] ?? null,
  };
}

/** The totals of each currency between two dates. */
export async function listTotals(idUser, range) {
  const groups = await db.financeTransaction.groupBy({
    by: ["currency", "type", "isRefund"],
    where: { idUser, date: between(range) },
    ...sums,
  });
  return getTotalsByCurrency(groups.map(toRow));
}

/** The sums of every day between two dates, in one currency. */
export async function listDays(idUser, currency, range) {
  const groups = await db.financeTransaction.groupBy({
    by: ["date", "type", "isRefund"],
    where: { idUser, currency, date: between(range) },
    ...sums,
  });
  return groups.map(toRow);
}

/** The expenses and refunds of every category between two dates, in one currency. */
export async function listCategorySums(idUser, currency, range) {
  const groups = await db.financeTransaction.groupBy({
    by: ["idCategory", "type", "isRefund"],
    where: { idUser, currency, type: "EXPENSE", date: between(range) },
    ...sums,
  });
  return groups.map(toRow);
}

const expensesIn = (idUser, currency, range) => ({
  idUser,
  currency,
  type: "EXPENSE",
  isRefund: false,
  date: between(range),
});

export async function listLargestExpenses(idUser, currency, range) {
  const rows = await db.financeTransaction.findMany({
    where: expensesIn(idUser, currency, range),
    orderBy: [{ amount: "desc" }, { date: "desc" }, { id: "desc" }],
    take: LIST_LENGTH,
    select: {
      id: true,
      date: true,
      amount: true,
      merchant: true,
      description: true,
      category: { select: { name: true, color: true } },
    },
  });
  return rows.map(toTransaction);
}

/** The expenses that have a merchant, the latest first. */
export async function listPurchases(idUser, currency, range) {
  const rows = await db.financeTransaction.findMany({
    where: { ...expensesIn(idUser, currency, range), merchant: { not: null } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    select: { merchant: true, amount: true },
  });
  return rows.map((row) => ({ ...row, amount: row.amount.toFixed(2) }));
}
