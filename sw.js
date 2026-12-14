/* Songbird, the app that used to live at this address, installed an offline
   helper (a service worker) at sw.js. Browsers check this file for updates,
   so this version replaces it: it deletes the saved Songbird files and
   switches itself off, so old copies can't mix with Quest Kit's files.
   Quest Kit itself doesn't use a service worker. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.registration.unregister(); }).then(function () {
    return self.clients.matchAll({ type: "window" });
  }).then(function (cs) { cs.forEach(function (c) { c.navigate(c.url); }); }));
});
