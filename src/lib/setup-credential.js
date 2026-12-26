import "server-only";

import { createHash, randomBytes } from "node:crypto";

export const SETUP_COOKIE = "obelisk_setup";
export const SETUP_LIFETIME_MINUTES = 30;

const hashToken = (token) => createHash("sha256").update(token).digest("hex");

/** Issues a credential for the user, replacing any previous one. */
export async function issueSetupCredential(tx, idUser) {
  const token = randomBytes(32).toString("base64url");
  const values = {
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + SETUP_LIFETIME_MINUTES * 60_000),
  };
  await tx.setupCredential.upsert({
    where: { idUser },
    create: { idUser, ...values },
    update: values,
  });
  return token;
}

export async function findSetupUser(client, token) {
  if (!token) return null;
  const credential = await client.setupCredential.findFirst({
    where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
    select: { user: { select: { id: true, name: true, email: true } } },
  });
  return credential?.user ?? null;
}

/**
 * Deletes the credential and reports whether this call was the one that did, so
 * two concurrent registrations can never both succeed.
 */
export async function consumeSetupCredential(tx, token, idUser) {
  if (!token) return false;
  const { count } = await tx.setupCredential.deleteMany({
    where: {
      idUser,
      tokenHash: hashToken(token),
      expiresAt: { gt: new Date() },
    },
  });
  return count === 1;
}
