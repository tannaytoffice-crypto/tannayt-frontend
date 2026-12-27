const CACHE_NAME = "tannayt-shell-v3";
const APP_SHELL = ["/", "/offline.html", "/manifest.webmanifest", "/tannayt-icon-v2.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("tannayt-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.headers.has("authorization")) return;

  // Les réponses Supabase, l'authentification et les données privées ne sont jamais mises en cache.
  if (/^\/(auth|rest|storage|functions|realtime|api)(\/|$)/.test(url.pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then((response) => response).catch(async () => {
        const appShell = await caches.match("/");
        const offline = await caches.match("/offline.html");
        return appShell || offline || Response.error();
      })
    );
    return;
  }

  // Les fichiers générés par Vite sont versionnés : cache prioritaire, réseau en secours.
  if (!["script", "style", "image", "font"].includes(request.destination)) return;
  event.respondWith(
    caches.match(request).then(async (cached) => {
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok && response.type === "basic") {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        return Response.error();
      }
    })
  );
});
