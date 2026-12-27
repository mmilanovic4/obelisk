import "server-only";

import { CATALOG } from "@/features/fitness/catalog/config";
import { db } from "@/lib/db";
import { isReferenceViolation, isUniqueViolation, UserError } from "@/lib/errors";

/** The five models share the operations used here, but not a common type. */
export const getDelegate = (client, type) =>
  ({
    sports: client.sport,
    exercises: client.exercise,
    locations: client.location,
    devices: client.device,
    labels: client.label,
  })[type];

const missing = (type) =>
  new UserError(`This ${CATALOG[type].singular} no longer exists.`);

/** Otherwise those activities could no longer be edited without losing data. */
async function checkSportStillFits(tx, idSport) {
  const sport = await tx.sport.findUniqueOrThrow({ where: { id: idSport } });
  const check = async (path, what, where) => {
    const count = await tx.activity.count({ where: { idSport, ...where } });
    if (!count) return;
    const message = `${count === 1 ? "1 activity of this sport has" : `${count} activities of this sport have`} ${what}, so this cannot be turned off.`;
    throw new UserError(message, [{ path, message }]);
  };
  if (!sport.usesDistance) {
    await check("usesDistance", "a distance", { distance: { not: null } });
  }
  if (!sport.usesExercises) {
    await check("usesExercises", "exercises", { exercises: { some: {} } });
  }
}

/** Creates an entry, or updates it when `id` is given. Returns its id. */
export async function saveEntry(idUser, type, id, data) {
  try {
    if (!id) {
      const created = await getDelegate(db, type).create({
        data: { ...data, idUser },
        select: { id: true },
      });
      return created.id;
    }
    await db.$transaction(async (tx) => {
      // Updating first waits for activities of this sport that are being saved
      // (see loadReferences), so the check below sees all of them.
      const { count } = await getDelegate(tx, type).updateMany({
        where: { id, idUser },
        data,
      });
      if (!count) throw missing(type);
      if (type === "sports") await checkSportStillFits(tx, id);
    });
    return id;
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const message = `Another ${CATALOG[type].singular} already uses this slug.`;
    throw new UserError(message, [{ path: "slug", message }]);
  }
}

export async function deleteEntry(idUser, type, id) {
  try {
    const { count } = await getDelegate(db, type).deleteMany({ where: { id, idUser } });
    if (!count) throw missing(type);
  } catch (error) {
    // The foreign key is the real guard, so there is no race with a new use.
    if (!isReferenceViolation(error)) throw error;
    throw new UserError(
      `This ${CATALOG[type].singular} is used by an activity and cannot be deleted.`,
    );
  }
}
