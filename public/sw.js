self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  // Never cache API routes or HTML/authenticated pages
  if (url.pathname.startsWith("/api/") || e.request.mode === "navigate") return;

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/logo.png" ||
    url.pathname === "/manifest.json"
  ) {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
  }
});
