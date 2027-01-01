import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { after, before, beforeEach, test } from "node:test";

import { createTestDatabase } from "@/lib/test-database";

const MIGRATION = "prisma/migrations/20261227153731_user_profile_names/migration.sql";

let drop = async () => {};
let db;
let account;
let profile;

before(async () => {
  drop = await createTestDatabase();
  ({ db } = await import("@/lib/db"));
  account = await import("@/lib/account");
  profile = await import("@/features/profile/service");
});
after(() => drop());

beforeEach(async () => {
  await db.sport.deleteMany();
  await db.label.deleteMany();
  await db.financeCategory.deleteMany();
  await db.user.deleteMany();
});

const names = { id: true, name: true, firstName: true, lastName: true };
const readUser = () => db.user.findFirstOrThrow({ select: names });

test("saving a profile keeps the combined name in step", async () => {
  await account.createInitialUser({ name: "Ana  Maria Kovač", email: "a@example.com" });
  const { id, ...created } = await readUser();
  assert.deepEqual(created, {
    name: "Ana Maria Kovač",
    firstName: "Ana",
    lastName: "Maria Kovač",
  });

  for (const [input, name] of [
    [{ firstName: " Ana Maria ", lastName: " Kovač " }, "Ana Maria Kovač"],
    [{ firstName: "Šana", lastName: "" }, "Šana"],
  ]) {
    const values = profile.profileSchema.parse(input);
    await profile.saveProfile(id, values);
    assert.deepEqual(await readUser(), { id, name, ...values });
  }

  // Whatever writes to the table, the names cannot drift apart.
  await assert.rejects(
    db.user.update({ where: { id }, data: { name: "Other" } }),
    /User_name_check/,
  );
});

test("a profile needs a first name and accepts nothing else", () => {
  const isValid = (input) => profile.profileSchema.safeParse(input).success;
  assert.equal(isValid({ firstName: "A", lastName: "" }), true);
  assert.equal(isValid({ firstName: "  ", lastName: "B" }), false);
  assert.equal(isValid({ firstName: "a".repeat(101), lastName: "" }), false);
  assert.equal(isValid({ firstName: "A", lastName: "", email: "b@example.com" }), false);
});

test("the migration splits existing names and keeps everything else", async () => {
  await db.$executeRaw`ALTER TABLE "User" DROP CONSTRAINT "User_name_check"`;
  await db.$executeRaw`ALTER TABLE "User" DROP COLUMN "firstName", DROP COLUMN "lastName"`;
  const cases = [
    ["Ada Lovelace", "Ada", "Lovelace", "Ada Lovelace"],
    ["Ludwig van  Beethoven", "Ludwig", "van  Beethoven", "Ludwig van  Beethoven"],
    ["Miloš", "Miloš", "", "Miloš"],
    ["  Ana   Kovač ", "Ana", "Kovač", "Ana Kovač"],
  ];
  const users = cases.map(([name, ...expected]) => ({ id: randomUUID(), name, expected }));
  const others = () => db.$queryRaw`
    SELECT "id"::text, "email", "updatedAt" FROM "User" ORDER BY "id"`;
  for (const { id, name } of users) {
    await db.$executeRaw`
      INSERT INTO "User" ("id", "name", "email")
      VALUES (${id}::uuid, ${name}, ${`${id}@example.com`})`;
    await db.$executeRaw`
      INSERT INTO "Session" ("id", "idUser", "token", "expiresAt")
      VALUES (${randomUUID()}::uuid, ${id}::uuid, ${id}, now())`;
  }
  const before = await others();

  const sql = await readFile(MIGRATION, "utf8");
  // The driver sends one statement at a time, which a DO block is.
  const body = sql.replaceAll(/^(BEGIN|COMMIT);$/gm, "");
  await db.$executeRawUnsafe(`DO $migration$ BEGIN ${body} END $migration$`);

  for (const { id, expected } of users) {
    const user = await db.user.findUniqueOrThrow({ where: { id }, select: names });
    assert.deepEqual([user.firstName, user.lastName, user.name], expected);
  }
  assert.deepEqual(await others(), before);
  assert.equal(await db.session.count(), users.length);
});
