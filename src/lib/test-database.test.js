import assert from "node:assert/strict";
import { test } from "node:test";

import { parseTestServerUrl } from "@/lib/test-database";

test("database tests accept only a plain URL of a local server", () => {
  for (const value of [
    "postgresql://postgres:dev@127.0.0.1:5432/postgres",
    "postgres://postgres@localhost:55432/postgres",
    "postgresql://postgres:dev@[::1]:5432/postgres",
  ]) {
    assert.equal(parseTestServerUrl(value).href, value);
  }
  for (const value of [
    undefined,
    "",
    "127.0.0.1:5432",
    "http://127.0.0.1:5432/postgres",
    "postgresql://db.example.com:5432/postgres",
    "postgresql://127.0.0.1:5432@db.example.com:5432/postgres",
    "postgresql://localhost.example.com:5432/postgres",
    // The driver prefers these options to the host and port before them.
    "postgresql://127.0.0.1:5432/postgres?host=db.example.com",
    "postgresql://127.0.0.1:5432/postgres?port=6543",
    "postgresql://127.0.0.1:5432/postgres?",
    "postgresql://127.0.0.1:5432/postgres#x",
    "postgresql://127.0.0.1:5432/postgres x",
    // Without a port, or with the database of an application.
    "postgresql://127.0.0.1/postgres",
    "postgresql://127.0.0.1:5432",
    "postgresql://127.0.0.1:5432/obelisk",
  ]) {
    assert.throws(() => parseTestServerUrl(value), /^Error: TEST_DATABASE_URL/, value);
  }
});
