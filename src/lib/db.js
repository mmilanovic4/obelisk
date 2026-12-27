import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@prisma/client";

/** A database that was suspended while idle can need a moment to wake up. */
export const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 30_000 };

export function createClient(connectionString = process.env.DATABASE_URL) {
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: 5,
    }),
    // Verbose Prisma errors echo query arguments, which are personal data.
    errorFormat: "minimal",
  });
}

const globalForDb = globalThis;

export const db = globalForDb.db ?? createClient();

if (process.env.NODE_ENV !== "production") globalForDb.db = db;
