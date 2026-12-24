/*
 * Offline support for the installable web app.
 * On install it caches every file of the build (listed in precache.json, written by the
 * vite.config.ts plugin), so the game runs with no connection after the first visit.
 * Pages are network-first (you get updates when online); everything else is cache-first.
 * BUILD_ID is replaced at build time, so each new build installs a fresh cache.
 */
const CACHE = "melongeddon-__BUILD_ID__";

// Music lives in its own cache, kept across builds (a replaced track gets a new file name).
const MUSIC = "music-melongeddon-1";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const list = await fetch("./precache.json", { cache: "no-store" }).then((r) => r.json());
      // "no-cache": ask the server whether each file changed. The browser's own copy of a picture may be a week old
      // (netlify.toml), and would be kept here as the new build's.
      await cache.addAll(["", ...list.files].map((f) => new Request(`./${f}`, { cache: "no-cache" })));
      await self.skipWaiting();
    })(),
  );
});

/** The game fetches a track whole, so there are no byte ranges to answer. */
async function music(req) {
  const cache = await caches.open(MUSIC);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const fresh = await fetch(req);
  if (fresh.status === 200) await cache.put(req, fresh.clone()).catch(() => {}); // a full disk only costs the saved copy
  return fresh;
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE && key.startsWith("melongeddon-")) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if (new URL(req.url).pathname.endsWith(".mp3")) {
    event.respondWith(music(req));
    return;
  }
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          const cache = await caches.open(CACHE);
          cache.put("./", fresh.clone());
          return fresh;
        } catch {
          return (await caches.match(req)) ?? (await caches.match("./")) ?? (await caches.match("./index.html")) ?? Response.error();
        }
      })(),
    );
    return;
  }
  event.respondWith(
    (async () => {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const fresh = await fetch(req);
      if (fresh.ok) (await caches.open(CACHE)).put(req, fresh.clone());
      return fresh;
    })(),
  );
});
