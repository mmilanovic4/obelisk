import "server-only";

import { createHash } from "node:crypto";

import { UserError } from "@/lib/errors";

/**
 * Records that a form or import is being saved, inside the transaction that
 * saves it. Returns false when exactly the same content was already saved under
 * this id, for example because the first response got lost, and refuses other
 * content. A concurrent duplicate waits here until the first one has finished.
 * `items` names what the user has to check then, such as "activities".
 */
export async function claimSubmission(tx, idUser, id, content, items) {
  const contentHash = createHash("sha256").update(JSON.stringify(content)).digest("hex");
  const { count } = await tx.submission.createMany({
    data: { id, idUser, contentHash },
    skipDuplicates: true,
  });
  if (count) return true;

  const earlier = await tx.submission.findUniqueOrThrow({
    where: { idUser_id: { idUser, id } },
  });
  if (earlier.contentHash !== contentHash) {
    throw new UserError(
      `This was already saved, with different content. Your latest changes were not saved. Check the list of ${items} first.`,
    );
  }
  return false;
}
