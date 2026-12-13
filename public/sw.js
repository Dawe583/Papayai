/* D94 - offline service worker. Vsechny znaky jsou ASCII, zakazane pomlcky
   U+2010 az U+2015 a U+2212 se sem nedostanou. Komentare cesky. */
const CACHE = "papayai-v1";
/* Cesty jsou scope-relative - appka zije pod /Papayai/ subpath na GitHub Pages
   a absolutni /app.js by precache addAll shodil (404 mimo scope). */
const SHELL = ["./", "./index.html", "./app.js", "./app.css", "./manifest.json", "./icon.svg", "./icon-192.png"];

/* Horni mez poctu polozek runtime cache (review infra): bez ni kazdy same-origin
   GET rostl cache donekonecna a kvota prohlizece je sdilena. keys() vraci polozky
   v poradi vlozeni, takze se maze od nejstarsich - chuda LRU. Limit musi byt nad
   velikosti precache shellu: po code splittingu ma shell ~74 polozek (vsechny lazy
   chunky) a limit 64 by trim mazal vlastni shell - offline boot by se rozbil
   uz pri prvnim runtime zapisu (VerifyPwa P0, 2026-11-30). 128 = shell + rezerva
   pro runtime pozadavky. Shell polozky se nikdy netrimuji - bez nich offline
   boot nefunguje, zatimco runtime zaznam lze vzdy znovu stahnout. */
const CACHE_LIMIT = 128;

/* Mnozina cest shellu resolvovana vuci scope - trim je chrani bez ohledu na to,
   jak stare jsou. SHELL je buildem prepisovan na aktualni seznam assetu. */
const shellUrls = new Set(SHELL.map((entry) => new URL(entry, self.registration.scope).href));

function trimCache(cache) {
  return cache.keys().then((keys) => {
    if (keys.length <= CACHE_LIMIT) return undefined;
    const excess = keys.length - CACHE_LIMIT;
    const victims = keys
      .filter((key) => !shellUrls.has(key.url))
      .slice(0, excess);
    return Promise.all(victims.map((key) => cache.delete(key)));
  });
}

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
        keys.filter((key) => key !== CACHE && /^papayai-(?:v\d+|[a-f0-9]{10})$/.test(key))
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

/* D104 - rezerva pro update flow v aplikaci: registrace muze pozadat
   cekajiciho worker, aby prebral kontrolu hned. */
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

/* D108b - push doruceni ze serveru, kdyz aplikace nebezi. Payload je json
   s title/body; poskozena data se tise ignoruji, zadne vymyslene texty. */
self.addEventListener("push", (event) => {
  let title = "Papayai";
  let body = "";
  try {
    const data = event.data ? event.data.json() : null;
    if (data && typeof data === "object") {
      if (typeof data.title === "string" && data.title) title = data.title;
      if (typeof data.body === "string") body = data.body;
    }
  } catch {
    /* Poskozeny payload neblokuje doruceni - titulek zustava vychozi. */
  }
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "./icon-192.png",
      badge: "./icon-192.png",
      data: { url: "./" },
    })
  );
});

/* Klik na oznameni otevre nebo zfokusuje aplikaci. */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) return client.focus();
      }
      return self.clients.openWindow("./");
    })
  );
});

/* Site: network-first, pri vypadku cache. Cizorode API volani (trhy) vzdy
   propustime na sit a nikdy je necachujeme - data musi byt cerstva. */
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  /* Immutable assety (chunks/[name]-[hash].js, app.[hash].js/css) jdou
     cache-first: obsah je verzovany v nazvu, takze zasah cache je vzdy
     korektni odpoved. Network-first by zdvojoval latenci a hlavne lamal
     stary tab po deployi - server stare chunky uz nema, zatimco cache ano
     (VerifySplit 2026-11-30). */
  const immutable = /\/chunks\/[^/]+-[A-Za-z0-9_-]{8}\.(js|css)$/.test(url.pathname) ||
    /\/app\.[a-f0-9]+\.(js|css)$/.test(url.pathname);
  if (immutable) {
    event.respondWith(
      caches.match(request).then((hit) => hit || fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy).then(() => trimCache(cache))));
        }
        return response;
      }))
    );
    return;
  }
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          /* Zapis do cache musi byt v waitUntil - bez nej muze browser
             SW zabit hned po respondWith a cache zustane neaktualni
             (review infra medium). */
          event.waitUntil(
            caches.open(CACHE)
              .then((cache) => cache.put(request, copy).then(() => trimCache(cache)))
          );
        }
        return response;
      })
      .catch(() => caches.match(request).then((hit) => {
        if (hit) return hit;
        if (request.mode === "navigate") return caches.match(new URL("index.html", self.registration.scope).href);
      }))
  );
});
