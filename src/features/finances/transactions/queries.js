import "server-only";

import { z } from "zod";

import { KINDS } from "@/features/finances/config";
import { compareCurrencies, CURRENCY_CODES } from "@/features/finances/currencies";
import { getTotalsByCurrency } from "@/features/finances/totals";
import { toIsoDate } from "@/lib/datetime";
import { db } from "@/lib/db";
import { escapeLike } from "@/lib/search";
import {
  dateParam,
  pageParam,
  periodParam,
  searchParam,
  textParam,
} from "@/lib/url-params";

export const PAGE_SIZE = 25;

export const currencyParam = z
  .string()
  .regex(/^[A-Z]{3}$/)
  .optional()
  .catch(undefined);

/** Reads filters from the URL and ignores anything malformed. */
export const transactionFiltersSchema = z
  .object({
    q: searchParam,
    kind: z.enum(Object.keys(KINDS)).optional().catch(undefined),
    category: textParam,
    merchant: z.uuid().optional().catch(undefined),
    currency: currencyParam,
    period: periodParam,
    from: dateParam,
    to: dateParam,
    page: pageParam,
  })
  .transform(({ from, to, ...filters }) => ({
    ...filters,
    // A period has its own dates, see `resolvePeriod`.
    ...(!filters.period && { from, to }),
  }));

function toWhere(idUser, { q, kind, category, merchant, currency, from, to }) {
  const contains = { contains: q && escapeLike(q), mode: "insensitive" };
  const { type, isRefund } = KINDS[kind] ?? {};
  return {
    idUser,
    ...(kind && { type, isRefund }),
    ...(category && { category: { slug: category } }),
    ...(merchant && { idMerchant: merchant }),
    ...(currency && { currency }),
    ...((from || to) && {
      date: {
        ...(from && { gte: new Date(from) }),
        ...(to && { lte: new Date(to) }),
      },
    }),
    ...(q && { OR: [{ merchant: { name: contains } }, { description: contains }] }),
  };
}

const fields = {
  id: true,
  type: true,
  isRefund: true,
  date: true,
  amount: true,
  currency: true,
  merchant: { select: { id: true, name: true } },
  description: true,
  category: { select: { id: true, name: true, slug: true, color: true } },
};

/**
 * A plain object that can be passed to client components, with an exact amount and the
 * name of the merchant.
 */
export const toTransaction = ({ merchant, ...row }) => ({
  ...row,
  merchant: merchant?.name ?? null,
  date: toIsoDate(row.date),
  amount: row.amount.toFixed(2),
});

/**
 * One page of the matching transactions, the latest first, and the totals of all of them.
 * `from` and `to` must already be the dates of the period.
 */
export async function listTransactions(idUser, filters) {
  const where = toWhere(idUser, filters);
  const [groups, rows] = await Promise.all([
    db.financeTransaction.groupBy({
      by: ["currency", "type", "isRefund"],
      where,
      _sum: { amount: true },
      _count: { _all: true },
    }),
    db.financeTransaction.findMany({
      where,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: fields,
    }),
  ]);
  const totals = getTotalsByCurrency(
    groups.map(({ _sum, _count, ...group }) => ({
      ...group,
      amount: _sum.amount.toFixed(2),
      count: _count._all,
    })),
  );
  const count = totals.reduce((sum, total) => sum + total.count, 0);
  return {
    totals,
    count,
    pageCount: Math.max(1, Math.ceil(count / PAGE_SIZE)),
    transactions: rows.map(toTransaction),
  };
}

export async function getTransaction(idUser, id) {
  if (!z.uuid().safeParse(id).success) return null;
  const row = await db.financeTransaction.findFirst({
    where: { id, idUser },
    select: { ...fields, revision: true },
  });
  return row && { ...toTransaction(row), idMerchant: row.merchant?.id ?? null };
}

/** The supported currencies and any others that a transaction has. */
export async function getCurrencyOptions(idUser) {
  const groups = await db.financeTransaction.groupBy({
    by: ["currency"],
    where: { idUser },
  });
  const used = groups.map(({ currency }) => currency);
  return [...new Set([...CURRENCY_CODES, ...used])].toSorted(compareCurrencies);
}
