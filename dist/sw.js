/* D94 - offline service worker. Vsechny znaky jsou ASCII, zakazane pomlcky
   U+2010 az U+2015 a U+2212 se sem nedostanou. Komentare cesky. */
const CACHE = "papayai-5df04d86eb";
const SHELL = ["/", "/index.html", "/app.js", "/app.css", "/manifest.json", "/icon.svg"];

/* Instalace predcacheje aplikanec shell a ihned se ujme kontroly. */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

/* Aktivace odstrani stare verze cache a prevezme jiz otevrene klienty. */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

/* Site: network-first, pri vypadku cache. Cizorode API volani (trhy) vzdy
   propustime na sit a nikdy je necachujeme - data musi byt cerstva. */
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((hit) => {
        if (hit) return hit;
        if (request.mode === "navigate") return caches.match("/index.html");
        return Response.error();
      }))
  );
});
