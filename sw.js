// 離線可用：先抓最新版，抓不到才用存下來的。引擎檔不會變，直接用存下來的。
const CACHE = "chess-weakness";
const FILES = ["./", "index.html", "style.css", "pieces.css", "app.js", "analysis.js", "extra.js", "bank.js", "board.js", "sound.js", "wood.js", "glossary.js", "grade.js", "openings.js", "openinfo.js", "feel.js", "store.js", "sources.js", "cloud.js", "config.js", "engine.js", "chess.js", "sf.js", "sf.wasm", "icon.svg", "icon-180.png", "icon-192.png", "icon-512.png", "manifest.json", "fonts/wenkai.woff2"];
addEventListener("install", e => { skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "no-cache" }))))); });
addEventListener("activate", e => e.waitUntil(clients.claim()));
addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), key = u.origin + u.pathname, old = await c.match(key);
    if (old && /\/sf\.(js|wasm)$/.test(u.pathname)) return old;
    try {
      const r = await fetch(e.request.url, { cache: "no-cache" });
      if (r.ok) await c.put(key, r.clone());
      return r;
    } catch (err) { if (old) return old; throw err; }
  })());
});
