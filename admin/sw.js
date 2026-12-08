/* Opens the manager app quickly: versioned files come from the phone first and are refreshed in the background. */
const C = "cm-app-1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || !u.searchParams.has("v")) return;
  e.respondWith(caches.open(C).then(async c => {
    const hit = await c.match(r);
    const fresh = fetch(r).then(async res => {
      if (res.ok) {
        for (const k of await c.keys()) if (new URL(k.url).pathname === u.pathname && k.url !== r.url) await c.delete(k);
        await c.put(r, res.clone());
      }
      return res;
    });
    if (!hit) return fresh;
    e.waitUntil(fresh.catch(() => { }));
    return hit;
  }));
});
