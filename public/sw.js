/* Wise Classrooms service worker.
 * Minimal: a fetch handler (required for installability) plus Web Push handlers
 * that are ready for the day a VAPID-backed push server is added. */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Network passthrough — presence of this handler makes the app installable.
self.addEventListener("fetch", () => {});

// --- Web Push groundwork (only fires once a push server is configured) ---
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = data.title || "Wise Classrooms";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "You have a new update.",
      icon: "/icon.svg",
      badge: "/icon.svg",
      data: { url: data.url || "/me" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/me";
  event.waitUntil(self.clients.openWindow(url));
});
