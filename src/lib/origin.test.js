import assert from "node:assert/strict";
import { test } from "node:test";

import { originSchema } from "@/lib/origin";

test("accepts only an exact HTTPS origin, or HTTP on localhost", () => {
  const isValid = (value) => originSchema.safeParse(value).success;
  for (const value of [
    "https://obelisk.example.ts.net",
    "https://obelisk.example.ts.net:8443",
    "http://localhost:3000",
    "http://obelisk.localhost:3000",
  ]) {
    assert.equal(isValid(value), true, value);
  }
  for (const value of [
    "",
    "obelisk.example.ts.net",
    "http://obelisk.example.ts.net",
    "http://notlocalhost",
    "http://localhost.example.com",
    "https://obelisk.example.ts.net/",
    "https://obelisk.example.ts.net/login",
    "https://user@obelisk.example.ts.net",
    "https://obelisk.example.ts.net:443",
    "ftp://localhost",
  ]) {
    assert.equal(isValid(value), false, value);
  }
});
