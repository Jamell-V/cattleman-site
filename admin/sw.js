/* The page and its versioned files come from the phone so it opens at once; a newer page is fetched for the next opening. */
const C = "cm-app-1";
const SHELL = new URL("./", self.location).href;
/* a redirected response cannot answer a page load, so store a clean copy */
const keep = async res => {
  if (!res.ok) return;
  const c = await caches.open(C);
  await c.put(SHELL, new Response(await res.clone().blob(), { headers: res.headers }));
};
const getShell = () => fetch(SHELL, { cache: "no-cache" }).then(async res => { await keep(res); return res.redirected ? fetch(SHELL) : res });
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(getShell().catch(() => { })) });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  if (r.mode === "navigate" && (u.pathname === new URL(SHELL).pathname || u.pathname === new URL("index.html", SHELL).pathname)) {
    const fresh = getShell();
    e.waitUntil(fresh.catch(() => { }));
    /* open the saved copy at once; the newer one is fetched behind for next time */
    e.respondWith(caches.open(C).then(c => c.match(SHELL)).then(hit => hit || fresh));
    return;
  }
  if (!u.searchParams.has("v")) return;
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
