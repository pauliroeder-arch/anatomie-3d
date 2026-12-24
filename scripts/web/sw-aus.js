// Notausgang (npm run web -- --ohne-offline): ersetzt den Service Worker auf jedem Gerät beim nächsten Besuch mit Netz,
// löscht nur die eigenen Offline-Speicher und meldet sich ab. Der Lernstand (localStorage) bleibt unberührt.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (ereignis) =>
  ereignis.waitUntil(
    (async () => {
      const vorsatz = `lernatlas:${new URL(self.registration.scope).pathname}:`;
      try {
        for (const name of await caches.keys()) if (name.startsWith(vorsatz)) await caches.delete(name);
      } finally {
        await self.registration.unregister();
      }
    })(),
  ),
);
