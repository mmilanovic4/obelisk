import "server-only";

import { z } from "zod";

import { INITIAL_CATEGORIES } from "@/features/finances/categories/initial";
import { INITIAL_LABELS } from "@/features/fitness/labels";
import { INITIAL_SPORTS } from "@/features/fitness/sports";

import { db, TRANSACTION_OPTIONS } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { issueSetupCredential } from "@/lib/setup-credential";
import { storableText } from "@/lib/validation";

const userSchema = z.object({
  name: storableText().trim().min(1).max(100),
  email: z.email().trim().toLowerCase(),
});

/** Creates the single account together with its preferences and initial entries. */
export async function createInitialUser(input) {
  const parsed = userSchema.safeParse(input);
  if (!parsed.success) throw new Error("Provide a valid --name and --email.");

  return db.$transaction(async (tx) => {
    // Serializes concurrent runs so that only one account can be created.
    await tx.$executeRaw`LOCK TABLE "public"."User" IN SHARE ROW EXCLUSIVE MODE`;
    if (await tx.user.count()) {
      throw new Error("An account already exists. Use setup-link instead.");
    }
    // Split like in the migration that added both names. Settings can correct it.
    const [firstName, ...rest] = parsed.data.name.split(/\s+/);
    const lastName = rest.join(" ");
    const user = await tx.user.create({
      data: {
        name: `${firstName} ${lastName}`.trim(),
        firstName,
        lastName,
        email: parsed.data.email,
        preferences: { create: {} },
        sports: { create: INITIAL_SPORTS },
        labels: { create: INITIAL_LABELS },
        financeCategories: { create: INITIAL_CATEGORIES },
      },
    });
    return issueSetupCredential(tx, user.id);
  }, TRANSACTION_OPTIONS);
}

/**
 * Every change to who can sign in takes this lock first and then checks its own
 * authority again. A sign-in or registration that was already under way when
 * access was revoked therefore fails instead of finishing afterwards.
 */
export async function lockAccount(tx, idUser) {
  await tx.$queryRaw`SELECT "id" FROM "public"."User" WHERE "id" = ${idUser}::uuid FOR NO KEY UPDATE`;
}

export async function issueSetupLink(options) {
  return db.$transaction(async (tx) => {
    const users = await tx.user.findMany({ select: { id: true, email: true }, take: 2 });
    if (!users.length) throw new Error("No account exists yet. Use create-user first.");
    if (users.length > 1) {
      throw new Error("More than one account exists, so nothing was changed.");
    }
    const [user] = users;
    await lockAccount(tx, user.id);
    if (options.revokePasskeys) {
      await tx.session.deleteMany({ where: { idUser: user.id } });
      await tx.passkey.deleteMany({ where: { idUser: user.id } });
    }
    return { email: user.email, token: await issueSetupCredential(tx, user.id) };
  }, TRANSACTION_OPTIONS);
}

/** How long a sign-in counts as proof that the user is present. */
export const REAUTHENTICATION_SECONDS = 5 * 60;

export const isRecentSignIn = (createdAt) =>
  Date.now() - createdAt.getTime() < REAUTHENTICATION_SECONDS * 1000;

/** Call it after `lockAccount`: the session may have been revoked meanwhile. */
export async function hasRecentSession(tx, idUser, idSession) {
  const session = await tx.session.findFirst({
    where: { id: idSession, idUser, expiresAt: { gt: new Date() } },
    select: { createdAt: true },
  });
  return !!session && isRecentSignIn(session.createdAt);
}

export async function deletePasskey(idUser, idSession, id) {
  await db.$transaction(async (tx) => {
    await lockAccount(tx, idUser);
    if (!(await hasRecentSession(tx, idUser, idSession))) {
      throw new UserError("Confirm your passkey before removing one.");
    }
    const passkeys = await tx.passkey.findMany({
      where: { idUser },
      select: { id: true },
    });
    if (!passkeys.some((passkey) => passkey.id === id)) {
      throw new UserError("This passkey no longer exists.");
    }
    if (passkeys.length === 1) {
      throw new UserError("Add another passkey before removing your last one.");
    }
    await tx.passkey.delete({ where: { id } });
    // A lost or stolen device must not stay signed in.
    await tx.session.deleteMany({ where: { idUser, id: { not: idSession } } });
  }, TRANSACTION_OPTIONS);
}

/** Never ends the session that asks for it, and does nothing if none is left. */
async function deleteOthers(idUser, idSession, where) {
  await db.$transaction(async (tx) => {
    await lockAccount(tx, idUser);
    const own = { id: idSession, idUser, expiresAt: { gt: new Date() } };
    if (!(await tx.session.count({ where: own }))) {
      throw new UserError("You have been signed out. Sign in again.");
    }
    await tx.session.deleteMany({
      where: { AND: [where, { idUser, id: { not: idSession } }] },
    });
  }, TRANSACTION_OPTIONS);
}

export const deleteOtherSession = (idUser, idSession, id) =>
  deleteOthers(idUser, idSession, { id });

export const deleteOtherSessions = (idUser, idSession) =>
  deleteOthers(idUser, idSession, {});
