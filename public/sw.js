/* Wise Classrooms service worker.
 *
 * Deliberately minimal. There is no offline cache: classroom content changes
 * constantly, and a stale cached announcement or class time is worse than an
 * honest "you're offline" from the browser.
 *
 * The fetch handler exists only because a service worker needs one for the app
 * to be installable. Notifications are in-app (the header bell plus the
 * installed app's icon badge), so there is no push handler to keep in sync.
 */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Network passthrough — presence of this handler makes the app installable.
self.addEventListener("fetch", () => {});
