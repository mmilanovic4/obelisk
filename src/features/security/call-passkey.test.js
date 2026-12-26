import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, test } from "node:test";

import { passkeyClient } from "@better-auth/passkey/client";
import { createAuthClient } from "better-auth/client";

import { callPasskey } from "@/features/security/call-passkey";
import { describePasskeyError } from "@/features/security/passkey-error";

/*
 * Runs the installed client against a server that fails in every way that matters.
 * `callPasskey` depends on when the client calls its hooks, so an upgrade that
 * changes this has to fail here.
 */

let server;
let authClient;
/** How the server answers the last request, the one that changes something. */
let answer;
/** What the browser does when it is asked for a passkey. */
let prompt;

const json = (response, status, body) => {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
};
/** Sends the headers and a part of the body, and then drops the connection. */
const interrupted = (status) => (response) => {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.write('{"session":');
  setTimeout(() => response.destroy(), 20);
};

before(async () => {
  server = createServer((request, response) => {
    if (request.url.includes("/verify-")) return answer(response);
    json(response, 200, { challenge: "AAAA", rp: {}, user: { id: "AAAA" } });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  authClient = createAuthClient({ baseURL, plugins: [passkeyClient()] });

  const bytes = new ArrayBuffer(4);
  const credential = {
    id: "AAAA",
    rawId: bytes,
    type: "public-key",
    response: {
      clientDataJSON: bytes,
      attestationObject: bytes,
      authenticatorData: bytes,
      signature: bytes,
    },
    getClientExtensionResults: () => ({}),
  };
  globalThis.PublicKeyCredential = function PublicKeyCredential() {};
  const ask = async () => prompt() ?? credential;
  Object.defineProperty(navigator, "credentials", { value: { get: ask, create: ask } });
});

after(() => server.close());

const ceremonies = {
  "signing in": (options) => authClient.signIn.passkey({}, options),
  "adding a passkey": (options) => authClient.passkey.addPasskey({}, options),
};

for (const [name, ceremony] of Object.entries(ceremonies)) {
  test(`${name} tells a refusal from an unknown outcome`, async (t) => {
    // The client logs every lost connection.
    t.mock.method(console, "error", () => {});
    prompt = () => {};
    const run = async (respond) => {
      answer = respond;
      return callPasskey(ceremony);
    };

    const { data, error } = await run((response) => json(response, 200, { ok: true }));
    assert.deepEqual([data, error], [{ ok: true }, null]);

    const unknown = { error: { code: "ANSWER_LOST" } };
    assert.deepEqual(await run((response) => response.destroy()), unknown);
    assert.deepEqual(await run(interrupted(200)), unknown);
    assert.deepEqual(await run(interrupted(500)), unknown);
    assert.match(describePasskeyError(unknown.error), /not known/);

    const code = "PASSKEY_NOT_FOUND";
    const refused = await run((response) => json(response, 400, { code }));
    assert.deepEqual([refused.error.code, refused.error.status], [code, 400]);
    const failed = await run((response) => json(response, 500, { code: "FAILED" }));
    assert.deepEqual([failed.error.code, failed.error.status], ["FAILED", 500]);
    // The status is known even though the explanation was lost.
    assert.deepEqual(await run(interrupted(429)), { error: { status: 429 } });
    assert.match(describePasskeyError({ status: 429 }), /Too many attempts/);
  });

  test(`${name} sends nothing when the passkey prompt fails`, async () => {
    answer = () => assert.fail("Nothing may be sent.");
    prompt = () => {
      throw new Error("Dismissed");
    };
    const { error } = await callPasskey(ceremony);
    assert.ok(!["ANSWER_LOST", "UNREACHABLE"].includes(error.code));
  });
}

test("an unreachable server is not taken for a cancelled prompt", async () => {
  const baseURL = "http://127.0.0.1:1";
  const offline = createAuthClient({ baseURL, plugins: [passkeyClient()] });
  const unreachable = { error: { code: "UNREACHABLE" } };
  for (const ceremony of [offline.signIn.passkey, offline.passkey.addPasskey]) {
    assert.deepEqual(await callPasskey((options) => ceremony({}, options)), unreachable);
  }
  assert.match(describePasskeyError(unreachable.error), /could not be reached/);
  assert.equal(describePasskeyError({ code: "AUTH_CANCELLED" }), null);
});
