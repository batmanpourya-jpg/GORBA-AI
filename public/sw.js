/* GORBA AI service worker — "همیشه وصل" shell for unstable Iranian networks.
 * - static build assets & icons: cache-first (immutable, instant loads)
 * - navigations: network-first with cached-shell fallback → the app ALWAYS
 *   opens even when the connection died mid-session
 * - /api/*: never cached (fresh data, job polling must always hit server)
 */
const CACHE = "gorba-shell-v7";
const PRECACHE = [
  "/",
  "/site.webmanifest",
  "/logo.png?v=4",
  "/favicon.ico?v=4",
  "/icon-192.png?v=4",
  "/icon-512.png?v=4",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => Promise.allSettled(PRECACHE.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const OFFLINE_HTML = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GORBA AI — آفلاین</title><style>body{margin:0;background:#0d0b17;color:#e5e7eb;font-family:system-ui,sans-serif;display:grid;place-items:center;height:100vh;text-align:center}h2{margin:0 0 8px;font-size:22px;background:linear-gradient(90deg,#8b5cf6,#3b82f6);-webkit-background-clip:text;background-clip:text;color:transparent}p{margin:0;color:#9ca3af;font-size:14px}</style></head><body><div><h2>GORBA AI</h2><p>اتصال برقرار نشد — اینترنت را چک کن؛ چند لحظه دیگر خودکار تلاش می‌شود.</p></div></body></html>`;

const timeoutFetch = (req, ms) => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  return fetch(req, { signal: ctl.signal }).finally(() => clearTimeout(t));
};

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/fonts/") ||
    url.pathname.startsWith("/icon-") ||
    url.pathname === "/logo.png" ||
    url.pathname === "/favicon.ico" ||
    url.pathname === "/apple-touch-icon.png"
  );
}

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    const c = await caches.open(CACHE);
    c.put(req, res.clone()).catch(() => undefined);
  }
  return res;
}

async function networkFirstNavigate(req) {
  try {
    const res = await timeoutFetch(req, 6000);
    if (res.ok) {
      const c = await caches.open(CACHE);
      c.put(req, res.clone()).catch(() => undefined);
    }
    return res;
  } catch {
    const cached = (await caches.match(req)) || (await caches.match("/"));
    return (
      cached ||
      new Response(OFFLINE_HTML, {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      })
    );
  }
}

async function staleWhileRevalidate(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req);
  const net = fetch(req)
    .then((res) => {
      if (res.ok) c.put(req, res.clone()).catch(() => undefined);
      return res;
    })
    .catch(() => hit);
  return hit || net;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // live data — always straight to server

  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(req).catch(() => fetch(req)));
    return;
  }
  if (req.mode === "navigate" || url.pathname === "/") {
    event.respondWith(networkFirstNavigate(req));
    return;
  }
  if (url.pathname === "/site.webmanifest") {
    event.respondWith(staleWhileRevalidate(req));
  }
});
