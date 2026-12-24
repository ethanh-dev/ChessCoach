// 分析結果存在 IndexedDB，複習進度存在 localStorage
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open("chess-weakness", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("games");
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
let dbp;
async function tx(mode, fn) {
  dbp ||= open();
  const t = (await dbp).transaction("games", mode), req = fn(t.objectStore("games"));
  return new Promise((ok, no) => { t.oncomplete = () => ok(req.result); t.onerror = () => no(t.error); });
}
export const getGame = k => tx("readonly", s => s.get(k)).catch(() => undefined);
export const putGame = (k, v) => tx("readwrite", s => s.put(v, k)).catch(() => {});
export const local = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
