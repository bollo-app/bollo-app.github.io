/* Fa funzionare l'app senza internet e la apre subito.
   IMPORTANTE: a ogni modifica dei file aumentare il numero di COPIA,
   altrimenti il telefono continua a usare la versione vecchia. */
const COPIA = "note-v11";
const FILE = ["./", "index.html", "style.css", "manifest.json", "icona-192.png", "icona-512.png", "icona-piena-512.png",
  "font-lora.woff2", "font-playfair.woff2", "font-nunito.woff2", "font-caveat.woff2", "font-oswald.woff2", "font-mono.woff2",
  "icone.js", "nodo.js", "testo.js", "incolla.js", "dati.js", "ia.js", "ui.js", "cassa.js", "detta.js", "app.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(COPIA).then((c) => c.addAll(FILE.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((nomi) => Promise.all(nomi.filter((n) => (n.startsWith("note-") || n.startsWith("bollo-")) && n !== COPIA).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(COPIA).then((c) => c.match(r, { ignoreSearch: true })).then((gia) => gia || fetch(r)));
});
