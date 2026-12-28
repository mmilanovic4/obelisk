"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { z } from "zod";

import { deleteOtherSession, deleteOtherSessions, deletePasskey } from "@/lib/account";
import { parseInput, runAction } from "@/lib/action";
import { getAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { UserError } from "@/lib/errors";
import {
  findSetupUser,
  SETUP_COOKIE,
  SETUP_LIFETIME_MINUTES,
} from "@/lib/setup-credential";
import { getCurrentUser } from "@/lib/session";
import { storableText } from "@/lib/validation";

/** The only action that works without a session. */
export async function startSetup(input) {
  const token = z.string().min(1).max(200).safeParse(input);
  if (!token.success || !(await findSetupUser(db, token.data))) return false;

  // A lingering session would otherwise take precedence over the credential.
  if (await getCurrentUser()) {
    await getAuth().api.signOut({ headers: await headers() });
  }
  (await cookies()).set(SETUP_COOKIE, token.data, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.BETTER_AUTH_URL?.startsWith("https://"),
    path: "/",
    maxAge: SETUP_LIFETIME_MINUTES * 60,
  });
  return true;
}

const renameSchema = z.object({
  id: z.uuid(),
  name: storableText().trim().min(1, "Enter a name.").max(60),
});

export async function renamePasskey(input) {
  return runAction(async (user) => {
    const { id, name } = parseInput(renameSchema, input);
    const { count } = await db.passkey.updateMany({
      where: { id, idUser: user.id },
      data: { name },
    });
    if (!count) throw new UserError("This passkey no longer exists.");
    revalidatePath("/settings/security");
  });
}

export async function removePasskey(input) {
  return runAction(async (user) => {
    await deletePasskey(user.id, user.idSession, parseInput(z.uuid(), input));
    revalidatePath("/settings/security");
  });
}

export async function signOutSession(input) {
  return runAction(async (user) => {
    await deleteOtherSession(user.id, user.idSession, parseInput(z.uuid(), input));
    revalidatePath("/settings/security");
  });
}

export async function signOutOtherSessions() {
  return runAction(async (user) => {
    await deleteOtherSessions(user.id, user.idSession);
    revalidatePath("/settings/security");
  });
}
