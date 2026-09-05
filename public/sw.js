/* Wise Classrooms service worker.
 *
 * Deliberately minimal. There is no offline cache here: classroom content
 * changes constantly, and a stale cached announcement or a stale class time is
 * worse than an honest "you're offline" from the browser. The fetch handler
 * exists because a service worker needs one to make the app installable.
 *
 * The push handlers are for the day a VAPID Web Push server is added. Today's
 * phone notifications go through ntfy (see src/lib/push/ntfy.ts), which the
 * person receives in the ntfy app — no subscription state is kept here.
 */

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
      // Same tag replaces an earlier notification about the same thing instead
      // of stacking three "class starting soon" cards on the lock screen.
      tag: data.tag || undefined,
      data: { url: data.url || "/me" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/me";

  // Reuse an open Wise Classrooms window when there is one — opening a fourth
  // copy of the app every time a notification is tapped is its own annoyance.
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        const url = new URL(target, self.location.origin);
        for (const client of clientList) {
          if (new URL(client.url).origin === url.origin && "focus" in client) {
            if ("navigate" in client) client.navigate(url.href).catch(() => {});
            return client.focus();
          }
        }
        return self.clients.openWindow(url.href);
      })
  );
});
