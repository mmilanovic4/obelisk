import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const LOOPBACK = ["localhost", "127.0.0.1", "[::1]"];

/**
 * Accepts only a plain URL of a server on this machine. Options are refused because
 * the driver prefers a `host` option to the host that is checked here. The database
 * must be the maintenance one, which no application keeps its data in.
 */
export function parseTestServerUrl(value) {
  if (!value) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Point it at a disposable local PostgreSQL, or use test:unit.",
    );
  }
  const url = URL.canParse(value) ? new URL(value) : null;
  const isAllowed =
    url &&
    /^postgres(ql)?:$/.test(url.protocol) &&
    LOOPBACK.includes(url.hostname) &&
    url.port &&
    url.pathname === "/postgres" &&
    !/[?#\s]/.test(value);
  if (!isAllowed) {
    throw new Error(
      "TEST_DATABASE_URL must look like postgresql://USER:PASSWORD@127.0.0.1:PORT/postgres, without any options.",
    );
  }
  return url;
}

/**
 * Creates an empty, migrated database on the test server, points DATABASE_URL at
 * it and returns a function that drops it. Existing databases are never used.
 * Call it before importing anything that connects.
 */
export async function createTestDatabase() {
  const url = parseTestServerUrl(process.env.TEST_DATABASE_URL);
  const serverUrl = url.href;
  const name = `obelisk_test_${randomUUID().replaceAll("-", "")}`;
  url.pathname = `/${name}`;
  process.env.DATABASE_URL = url.href;

  const { createClient, db } = await import("@/lib/db");
  const server = createClient(serverUrl);
  await server.$executeRawUnsafe(`CREATE DATABASE "${name}"`);
  const drop = async () => {
    await db.$disconnect();
    await server.$executeRawUnsafe(`DROP DATABASE "${name}" WITH (FORCE)`);
    await server.$disconnect();
  };
  try {
    execFileSync("npx", ["prisma", "migrate", "deploy"], {
      env: { ...process.env, DATABASE_URL_UNPOOLED: url.href },
      stdio: "pipe",
    });
  } catch (error) {
    await drop();
    throw error;
  }
  return drop;
}
