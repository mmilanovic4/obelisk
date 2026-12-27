import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";

import { INITIAL_LABELS } from "@/features/fitness/labels";
import { INITIAL_SPORTS } from "@/features/fitness/sports";
import { createTestDatabase } from "@/lib/test-database";

let drop = async () => {};
let db;
let account;
let setup;
let idUser;

before(async () => {
  drop = await createTestDatabase();
  ({ db } = await import("@/lib/db"));
  account = await import("@/lib/account");
  setup = await import("@/lib/setup-credential");
});
after(() => drop());

beforeEach(async () => {
  await db.sport.deleteMany();
  await db.label.deleteMany();
  await db.user.deleteMany();
  await account.createInitialUser({ name: "Test", email: "test@example.com" });
  ({ id: idUser } = await db.user.findFirstOrThrow());
});

const addPasskey = () =>
  db.passkey.create({
    data: {
      idUser,
      publicKey: "key",
      credentialID: randomUUID(),
      counter: 0,
      deviceType: "multiDevice",
      backedUp: true,
    },
  });
const addSession = (createdAt = new Date()) =>
  db.session.create({
    data: {
      idUser,
      token: randomUUID(),
      createdAt,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
/** Only one of the competing requests may win. The others lose for this reason. */
function assertOneWinner(results, reason) {
  const refused = results.filter((result) => result.status === "rejected");
  assert.equal(refused.length, results.length - 1);
  for (const { reason: error } of refused) assert.match(error.message, reason);
}

test("creates only one account, even concurrently", async () => {
  await db.sport.deleteMany();
  await db.label.deleteMany();
  await db.user.deleteMany();
  const create = () => account.createInitialUser({ name: "A", email: "a@example.com" });
  assertOneWinner(
    await Promise.allSettled([create(), create(), create()]),
    /already exists/,
  );
  assert.equal(await db.user.count(), 1);
});

test("a new account starts with its sports and labels", async () => {
  const orderBy = { slug: "asc" };
  const bySlug = (a, b) => (a.slug < b.slug ? -1 : 1);
  const labels = await db.label.findMany({ where: { idUser }, orderBy });
  assert.deepEqual(
    labels.map(({ name, slug, color }) => ({ name, slug, color })),
    INITIAL_LABELS.toSorted(bySlug),
  );
  assert.equal(await db.sport.count({ where: { idUser } }), INITIAL_SPORTS.length);
});

test("concurrent removals never remove the last passkey", async () => {
  const passkeys = [await addPasskey(), await addPasskey()];
  const session = await addSession();
  await addSession();
  const results = await Promise.allSettled(
    passkeys.map(({ id }) => account.deletePasskey(idUser, session.id, id)),
  );
  assertOneWinner(results, /before removing your last one/);
  assert.equal(await db.passkey.count(), 1);
  assert.deepEqual(
    (await db.session.findMany()).map(({ id }) => id),
    [session.id],
  );
});

test("removing a passkey needs a recent session that still exists", async () => {
  const { id } = await addPasskey();
  await addPasskey();
  const limit = account.REAUTHENTICATION_SECONDS * 1000;
  const old = await addSession(new Date(Date.now() - limit));
  await assert.rejects(account.deletePasskey(idUser, old.id, id), /Confirm your passkey/);
  await assert.rejects(
    account.deletePasskey(idUser, randomUUID(), id),
    /Confirm your passkey/,
  );
  assert.equal(await db.passkey.count(), 2);
  const recent = await addSession(new Date(Date.now() - limit + 10_000));
  await account.deletePasskey(idUser, recent.id, id);
});

test("recovery revokes everything and replaces the setup link", async () => {
  const { token: earlier } = await account.issueSetupLink({ revokePasskeys: false });
  await addPasskey();
  await addSession();
  const { token } = await account.issueSetupLink({ revokePasskeys: true });
  assert.equal(await db.passkey.count(), 0);
  assert.equal(await db.session.count(), 0);
  assert.equal(await setup.findSetupUser(db, earlier), null);
  const consume = () => setup.consumeSetupCredential(db, token, idUser);
  assert.deepEqual((await Promise.all([consume(), consume()])).sort(), [false, true]);
});

test("recovery changes nothing when the account is ambiguous", async () => {
  await addPasskey();
  const other = { name: "Other", firstName: "Other", lastName: "" };
  await db.user.create({ data: { ...other, email: "other@example.com" } });
  await assert.rejects(account.issueSetupLink({ revokePasskeys: true }), /More than one/);
  assert.equal(await db.passkey.count(), 1);
});
