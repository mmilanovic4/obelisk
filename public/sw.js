/*
 * Shows a generic page when a navigation finds no connection. That page is the only
 * thing ever cached. All other requests, such as data, sign-in and files, are left to
 * the browser. Change the name of the cache together with offline.html.
 */
const CACHE = "obelisk-offline-1";
const OFFLINE_PAGE = "/offline.html";

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_PAGE, { cache: "reload" }))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== CACHE).map((n) => caches.delete(n))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.mode !== "navigate" || request.method !== "GET") return;
  event.respondWith(
    fetch(request).catch(
      async () => (await caches.match(OFFLINE_PAGE)) ?? Response.error(),
    ),
  );
});
