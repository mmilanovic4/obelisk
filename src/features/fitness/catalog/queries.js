import "server-only";

import { CATALOG_TYPES } from "@/features/fitness/catalog/config";
import { getDelegate } from "@/features/fitness/catalog/service";
import { db } from "@/lib/db";

const base = { id: true, name: true, slug: true };
const sportFields = { ...base, usesDistance: true, usesExercises: true };
const orderBy = { name: "asc" };

/** What each type shows in the catalog, and the relation that counts its uses. */
const LISTS = {
  sports: { fields: { ...sportFields, color: true }, uses: "activities" },
  exercises: { fields: base, uses: "activityExercises" },
  locations: { fields: base, uses: "activities" },
  devices: { fields: { ...base, manufacturer: true, model: true }, uses: "recordings" },
};

export async function listCatalogEntries(idUser, type) {
  const { fields, uses } = LISTS[type];
  const rows = await getDelegate(db, type).findMany({
    where: { idUser },
    orderBy,
    select: { ...fields, _count: { select: { [uses]: true } } },
  });
  return rows.map(({ _count, ...row }) => ({ ...row, usageCount: _count[uses] }));
}

/** The entries to choose from, by type. Name only the types that are needed. */
export async function getCatalogOptions(idUser, types = CATALOG_TYPES) {
  const lists = await Promise.all(
    types.map((type) =>
      getDelegate(db, type).findMany({
        where: { idUser },
        orderBy,
        select: type === "sports" ? sportFields : base,
      }),
    ),
  );
  return Object.fromEntries(types.map((type, index) => [type, lists[index]]));
}
