import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");

/** Runs sw.js with a stand-in for the browser's caches and network. */
function startWorker({ fetch }) {
  const listeners = {};
  const stores = new Map([["obelisk-offline-0", new Map()]]);
  const caches = {
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return { add: async ({ url }) => store.set(url, `cached ${url}`) };
    },
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    match: async (url) => [...stores.values()].find((store) => store.has(url))?.get(url),
  };
  class Request {
    constructor(url) {
      this.url = url;
    }
  }
  const self = {
    addEventListener: (type, listener) => (listeners[type] = listener),
    skipWaiting() {},
    clients: { claim: async () => {} },
  };
  runInNewContext(source, { self, caches, fetch, Request, Response });
  return {
    stores,
    async dispatch(type, request) {
      let result;
      const keep = (promise) => (result = promise);
      listeners[type]({ request, waitUntil: keep, respondWith: keep });
      return result && (await result);
    },
  };
}

const navigation = { mode: "navigate", method: "GET", url: "/fitness/activities" };

test("the offline page is the only thing the service worker caches", async () => {
  const worker = startWorker({ fetch: async () => "from the network" });
  await worker.dispatch("install");
  await worker.dispatch("activate");
  assert.equal(await worker.dispatch("fetch", navigation), "from the network");
  assert.deepEqual(
    [...worker.stores.values()].map((store) => [...store.keys()]),
    [["/offline.html"]],
  );
});

test("a navigation without a connection shows the offline page", async () => {
  const worker = startWorker({ fetch: async () => Promise.reject(new TypeError()) });
  await worker.dispatch("install");
  assert.equal(await worker.dispatch("fetch", navigation), "cached /offline.html");
});

test("the service worker leaves all other requests to the browser", async () => {
  const worker = startWorker({ fetch: () => assert.fail("not its request") });
  for (const request of [
    { mode: "cors", method: "GET", url: "/api/auth/get-session" },
    { mode: "same-origin", method: "POST", url: "/fitness/activities/new" },
    { mode: "no-cors", method: "GET", url: "/logo.svg" },
    { mode: "navigate", method: "POST", url: "/login" },
  ]) {
    assert.equal(await worker.dispatch("fetch", request), undefined);
  }
});
