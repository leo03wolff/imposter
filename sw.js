// Offline-Ablage. VERSION bei jeder Veröffentlichung erhöhen, sonst bekommt niemand die Änderung.
const VERSION = 5;
const CACHE = `imposter-v${VERSION}`;
const WORDS = [
  "essen", "tiere", "natur", "berufe", "haushalt", "kleidung", "sport", "freizeit", "musik", "filme", "spiele",
  "laender", "gebaeude", "verkehr", "technik", "koerper", "schule", "geschichte", "personen", "fantasy", "feste", "gefuehle",
];
const FILES = [
  "index.html", "style.css", "manifest.webmanifest",
  "js/app.js", "js/card.js", "js/fit.js", "js/logic.js", "js/store.js", "js/words.js",
  "fonts/fraunces-latin-600-normal.woff2",
  "icons/icon.svg", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png",
  "words/index.json", ...WORDS.map((id) => `words/${id}.txt`),
];

self.addEventListener("install", (event) => {
  // Alles oder nichts, und frisch vom Server statt aus dem Browser-Zwischenspeicher.
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith("imposter-") && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

// Die Seite meldet sich, sobald sie selbst fertig geladen ist. So mischen sich nie zwei Versionen.
self.addEventListener("message", (event) => { if (event.data === "activate") self.skipWaiting(); });

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  const wanted = request.mode === "navigate" ? new URL("index.html", registration.scope).href : request;
  event.respondWith(
    caches.open(CACHE).then((c) => c.match(wanted, { ignoreSearch: true })).then((hit) => hit ?? fetch(request))
  );
});
