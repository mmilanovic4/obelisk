import "server-only";

import { randomUUID } from "node:crypto";

import { merchantKey } from "@/features/finances/merchant";
import { db } from "@/lib/db";
import { isReferenceViolation, isUniqueViolation, UserError } from "@/lib/errors";

const missing = () => new UserError("This merchant no longer exists.");

async function refuseUsedName(save) {
  try {
    return await save();
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const message = "You already have a merchant with this name.";
    throw new UserError(message, [{ path: "name", message }]);
  }
}

/** Returns the id of the new merchant. */
export const createMerchant = (idUser, data) =>
  refuseUsedName(async () => {
    const { id } = await db.financeMerchant.create({
      data: { ...data, idUser },
      select: { id: true },
    });
    return id;
  });

/** All transactions of the merchant show the new name. */
export const renameMerchant = (idUser, id, data) =>
  refuseUsedName(async () => {
    const { count } = await db.financeMerchant.updateMany({ where: { id, idUser }, data });
    if (!count) throw missing();
  });

/** Transactions keep an archived merchant. It is only no longer offered for new ones. */
export async function setMerchantArchived(idUser, id, isArchived) {
  const { count } = await db.financeMerchant.updateMany({
    where: { id, idUser },
    data: { archivedAt: isArchived ? new Date() : null },
  });
  if (!count) throw missing();
}

export async function deleteMerchant(idUser, id) {
  try {
    const { count } = await db.financeMerchant.deleteMany({ where: { id, idUser } });
    if (!count) throw missing();
  } catch (error) {
    // The foreign key is the real guard, so there is no race with a new use.
    if (!isReferenceViolation(error)) throw error;
    throw new UserError(
      "This merchant is used by a transaction and cannot be deleted. Archive it instead.",
    );
  }
}

/** The merchants of the user by `merchantKey`, also the archived ones. */
export async function getMerchantsByKey(tx, idUser) {
  const merchants = await tx.financeMerchant.findMany({
    where: { idUser },
    select: { id: true, name: true },
  });
  return new Map(merchants.map((merchant) => [merchantKey(merchant.name), merchant]));
}

/** The same, after adding those of the `names` that are missing. A name can be null. */
export async function addMissingMerchants(tx, idUser, names) {
  const merchants = await getMerchantsByKey(tx, idUser);
  const created = [];
  for (const name of names) {
    const key = merchantKey(name);
    if (!key || merchants.has(key)) continue;
    const merchant = { id: randomUUID(), name };
    merchants.set(key, merchant);
    created.push({ ...merchant, idUser });
  }
  if (created.length) await tx.financeMerchant.createMany({ data: created });
  return merchants;
}
