import "server-only";

import { z } from "zod";

import { db } from "@/lib/db";
import { storableText } from "@/lib/validation";

export const profileSchema = z.strictObject({
  firstName: storableText().trim().min(1, "Enter a first name.").max(100),
  lastName: storableText().trim().max(100),
});

/** Better Auth reads `name`. A CHECK constraint keeps it equal to this combination. */
export async function saveProfile(idUser, { firstName, lastName }) {
  await db.user.update({
    where: { id: idUser },
    data: { firstName, lastName, name: `${firstName} ${lastName}`.trim() },
  });
}
