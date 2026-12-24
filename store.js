// 對局分析存在 IndexedDB，設定與複習進度存在 localStorage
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
  return new Promise((ok, no) => { t.oncomplete = () => ok(req.result); t.onerror = t.onabort = () => no(t.error); });
}
const prefix = user => `v3|${user.toLowerCase()}|`;
export const loadGames = user => tx("readonly", s => s.getAll(IDBKeyRange.bound(prefix(user), prefix(user) + "\uffff"))).catch(() => []);
export const saveGame = (user, g) => tx("readwrite", s => s.put(g, prefix(user) + g.id)).catch(() => {});
export const local = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} local.changed?.(k); },
  changed: null,  // 有進度寫入時通知雲端同步
};
