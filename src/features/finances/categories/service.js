import "server-only";

import { db } from "@/lib/db";
import { isReferenceViolation, isUniqueViolation, UserError } from "@/lib/errors";

const missing = () => new UserError("This category no longer exists.");

/** Says in which field to choose something else. */
async function refuseUsedSlug(save) {
  try {
    return await save();
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const message = "Another category already uses this slug.";
    throw new UserError(message, [{ path: "slug", message }]);
  }
}

/** Returns the id of the new category. */
export const createCategory = (idUser, data) =>
  refuseUsedSlug(async () => {
    const { id } = await db.financeCategory.create({
      data: { ...data, idUser },
      select: { id: true },
    });
    return id;
  });

/** `data` never has a type, see `categoryUpdateSchema`. */
export const updateCategory = (idUser, id, data) =>
  refuseUsedSlug(async () => {
    const { count } = await db.financeCategory.updateMany({ where: { id, idUser }, data });
    if (!count) throw missing();
  });

/** Transactions keep an archived category. It is only no longer offered for new ones. */
export async function setCategoryArchived(idUser, id, isArchived) {
  const { count } = await db.financeCategory.updateMany({
    where: { id, idUser },
    data: { archivedAt: isArchived ? new Date() : null },
  });
  if (!count) throw missing();
}

export async function deleteCategory(idUser, id) {
  try {
    const { count } = await db.financeCategory.deleteMany({ where: { id, idUser } });
    if (!count) throw missing();
  } catch (error) {
    // The foreign key is the real guard, so there is no race with a new use.
    if (!isReferenceViolation(error)) throw error;
    throw new UserError(
      "This category is used by a transaction and cannot be deleted. Archive it instead.",
    );
  }
}
