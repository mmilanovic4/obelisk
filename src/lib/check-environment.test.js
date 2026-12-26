import assert from "node:assert/strict";
import { test } from "node:test";

import { checkEnvironment } from "@/lib/check-environment";
import { databaseUrlSchema } from "@/lib/database-url";

const valid = {
  DATABASE_URL: "postgresql://user:password@db.example.com/obelisk?sslmode=verify-full",
  BETTER_AUTH_SECRET: "q7fJ2mX9vK4sT8wB1nR6yL3pD5hG0cZa",
  BETTER_AUTH_URL: "https://obelisk.example.ts.net",
};

/** Returns what the server would print before it stops, or null if it starts. */
function start(t, values) {
  const { env } = process;
  let output = null;
  const exit = t.mock.method(process, "exit", () => {});
  const print = t.mock.method(console, "error", (text) => {
    output = text;
  });
  process.env = { ...env, ...valid, ...values };
  checkEnvironment();
  process.env = env;
  assert.equal(exit.mock.callCount(), output === null ? 0 : 1);
  exit.mock.restore();
  print.mock.restore();
  return output;
}

test("starts only with a real secret", (t) => {
  assert.equal(start(t, {}), null);
  for (const secret of [
    "",
    " ".repeat(40),
    `short${" ".repeat(40)}`,
    "replace-with-at-least-32-random-characters",
    " replace-with-at-least-32-random-characters ",
  ]) {
    const output = start(t, { BETTER_AUTH_SECRET: secret });
    // The value itself must not be printed.
    assert.equal(output, "Missing or invalid environment variables: BETTER_AUTH_SECRET");
  }
});

test("starts only over HTTPS, except on localhost", (t) => {
  assert.match(
    start(t, { BETTER_AUTH_URL: "http://obelisk.example.ts.net" }),
    /AUTH_URL/,
  );
  assert.equal(start(t, { BETTER_AUTH_URL: "http://localhost:3000" }), null);
});

test("requires a complete database URL", () => {
  const isValid = (value) => databaseUrlSchema.safeParse(value).success;
  for (const value of [
    valid.DATABASE_URL,
    "postgres://localhost:5432/obelisk",
    "postgresql://user@[::1]/obelisk?schema=public",
  ]) {
    assert.equal(isValid(value), true, value);
  }
  for (const value of [
    "",
    "postgresql:example",
    "postgresql://",
    "postgresql:///obelisk",
    "postgresql://localhost",
    "postgresql://localhost/",
    "mysql://localhost/obelisk",
    "postgresql://localhost/obelisk?schema=other",
  ]) {
    assert.equal(isValid(value), false, value);
  }
});
