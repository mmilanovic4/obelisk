import "server-only";

import { randomInt } from "node:crypto";

import { Prisma } from "@prisma/client";
import { createClient, db } from "@/lib/db";

/**
 * Proves that the application's connection and the direct one used by migrations
 * reach the same database: an advisory lock held through one must be visible
 * through the other. Comparing the URLs could not tell, as they always differ.
 * Both must also resolve plain table names in the `public` schema.
 */
export async function describeDatabase(directUrl) {
  const direct = createClient(directUrl);
  try {
    return await direct.$transaction(async (tx) => {
      const key = randomInt(2 ** 47);
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(${key}::bigint)::text`;
      const [{ isFree }] = await db.$queryRaw`
        SELECT pg_try_advisory_xact_lock(${key}::bigint) AS "isFree"`;
      if (isFree) {
        throw new Error(
          "DATABASE_URL and DATABASE_URL_UNPOOLED lead to different databases.",
        );
      }

      for (const [variable, client] of [
        ["DATABASE_URL", db],
        ["DATABASE_URL_UNPOOLED", tx],
      ]) {
        const [{ schema }] = await client.$queryRaw`
          SELECT current_schema()::text AS schema`;
        if (schema !== "public") {
          throw new Error(
            `${variable} uses the schema "${schema}" instead of "public". Check its options and the search_path of its role.`,
          );
        }
      }

      const [{ name }] = await tx.$queryRaw`
        SELECT current_database()::text AS name`;
      const tables = await tx.$queryRaw`
        SELECT schemaname::text AS schema, count(*)::int AS count FROM pg_tables
        WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
        GROUP BY 1 ORDER BY 1`;
      const contents = tables.map(({ schema, count }) => `${schema} (${count} tables)`);
      return [
        `Both connections lead to the database "${name}".`,
        `It contains: ${contents.join(", ") || "no tables"}.`,
      ].join("\n");
    });
  } finally {
    await direct.$disconnect();
  }
}

/**
 * Reads every model through the application's own client, which selects all
 * columns. This finds tables that ended up in another schema and databases that
 * were created from an earlier version of the initial migration.
 */
export async function checkTables() {
  const missing = [];
  for (const model of Object.values(Prisma.ModelName)) {
    const delegate = Reflect.get(db, model[0].toLowerCase() + model.slice(1));

    try {
      await delegate.findFirst();
    } catch (error) {
      const { code } = error;
      if (code !== "P2021" && code !== "P2022") throw error; // Table or column.
      missing.push(model);
    }
  }
  if (missing.length) {
    throw new Error(
      `The application cannot use these tables: ${missing.join(", ")}. They are missing from the "public" schema or do not match this version.`,
    );
  }
}
