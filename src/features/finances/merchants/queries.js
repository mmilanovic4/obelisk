import "server-only";

import { db } from "@/lib/db";

const fields = { id: true, name: true, archivedAt: true };

const toMerchant = ({ archivedAt, ...merchant }) => ({
  ...merchant,
  isArchived: archivedAt !== null,
});

const byName = { orderBy: [{ name: "asc" }, { id: "asc" }] };

/** All merchants, also the archived ones, because transactions can still have them. */
export async function getMerchantOptions(idUser) {
  const rows = await db.financeMerchant.findMany({
    where: { idUser },
    ...byName,
    select: fields,
  });
  return rows.map(toMerchant);
}

/** The same with the number of transactions of each merchant. */
export async function listMerchants(idUser) {
  const rows = await db.financeMerchant.findMany({
    where: { idUser },
    ...byName,
    select: { ...fields, _count: { select: { transactions: true } } },
  });
  return rows.map(({ _count, ...row }) => ({
    ...toMerchant(row),
    usageCount: _count.transactions,
  }));
}
