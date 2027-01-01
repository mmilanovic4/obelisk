import "server-only";

import { db } from "@/lib/db";

const fields = {
  id: true,
  type: true,
  name: true,
  slug: true,
  color: true,
  archivedAt: true,
};

const toCategory = ({ archivedAt, ...category }) => ({
  ...category,
  isArchived: archivedAt !== null,
});

const byName = { orderBy: [{ name: "asc" }, { id: "asc" }] };

/** All categories, also the archived ones, because transactions can still have them. */
export async function getCategoryOptions(idUser) {
  const rows = await db.financeCategory.findMany({
    where: { idUser },
    ...byName,
    select: fields,
  });
  return rows.map(toCategory);
}

/** The same with the number of transactions in each category. */
export async function listCategories(idUser) {
  const rows = await db.financeCategory.findMany({
    where: { idUser },
    ...byName,
    select: { ...fields, _count: { select: { transactions: true } } },
  });
  return rows.map(({ _count, ...row }) => ({
    ...toCategory(row),
    usageCount: _count.transactions,
  }));
}
