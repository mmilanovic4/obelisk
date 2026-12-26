import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { after, before, test } from "node:test";

import { createTestDatabase } from "@/lib/test-database";

let drop = async () => {};
let db;
let url = "";

before(async () => {
  drop = await createTestDatabase();
  ({ db } = await import("@/lib/db"));
  url = process.env.DATABASE_URL ?? "";
});
after(() => drop());

const withOption = (name, value) => {
  const changed = new URL(url);
  changed.searchParams.set(name, value);
  return changed.href;
};

/** Runs an npm script like a user would and returns its exit code and output. */
const run = (args, runtime = url, direct = url) =>
  new Promise((resolve) => {
    execFile(
      "npm",
      ["run", "--silent", ...args],
      { env: { ...process.env, DATABASE_URL: runtime, DATABASE_URL_UNPOOLED: direct } },
      (error, stdout, stderr) =>
        resolve({ code: error ? 1 : 0, output: stdout + stderr }),
    );
  });
const check = ["admin", "check-database"];

test("accepts a migrated public schema", async () => {
  for (const runtime of [url, withOption("schema", "public")]) {
    const { code, output } = await run([...check, "--", "--migrated"], runtime);
    assert.equal(code, 0, output);
    assert.match(output, /finds all its tables/);
  }
});

test("stops a migration into another schema", async () => {
  const alternate = withOption("schema", "alternate");
  const results = await Promise.all([
    run(["db:migrate"], url, alternate),
    run(["db:migrate"], alternate, url),
  ]);
  for (const { code, output } of results) {
    assert.equal(code, 1);
    assert.match(output, /Remove the "schema" option/);
  }
  const schemas = await db.$queryRaw`
    SELECT 1 FROM pg_namespace WHERE nspname = 'alternate'`;
  assert.deepEqual(schemas, []);
});

test("notices a search path that leads elsewhere", async () => {
  await db.$executeRaw`CREATE SCHEMA other`;
  const other = withOption("options", "-c search_path=other");
  const [runtime, direct] = await Promise.all([
    run(check, other),
    run(check, url, other),
  ]);
  assert.match(runtime.output, /DATABASE_URL uses the schema "other"/);
  assert.match(direct.output, /DATABASE_URL_UNPOOLED uses the schema "other"/);
  assert.deepEqual([runtime.code, direct.code], [1, 1]);
});

test("notices tables from an earlier initial migration", async () => {
  const migrated = [...check, "--", "--migrated"];
  await db.$executeRaw`DROP TABLE "Submission"`;
  await db.$executeRaw`ALTER TABLE "Sport" DROP COLUMN "usesDistance"`;
  const { code, output } = await run(migrated);
  assert.equal(code, 1);
  assert.match(output, /cannot use these tables: Sport, Submission\./);
});
