// 雲端同步：登入、合併兩台裝置的進度、上傳下載分析結果
import { CLOUD } from "./config.js";

const KEY = "cwa:cloud", TRY = "cwa:cloud-login";
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

export const cloudOn = !!CLOUD;
export const cloud = { ...{ token: "", rev: 0, stateRev: 0, up: {}, accounts: [], at: 0 }, ...read(KEY, {}) };
const save = () => write(KEY, cloud.token ? cloud : null);
export function forget() { Object.assign(cloud, { token: "", rev: 0, stateRev: 0, up: {}, accounts: [], at: 0 }); save(); }

const TEXT = {
  denied: "你取消了登入。", expired: "這次登入已失效，請再登入一次。", provider: "登入服務沒有回應，請再試一次。", full: "雲端已達人數上限。",
  google_setup: "Google 登入還沒設定好，先用 lichess 登入。", signed_out: "雲端登入已過期，請重新登入。", too_big: "資料太大，沒有上傳。", offline: "連不上雲端", no_database: "雲端資料庫還沒接上，檢查 Worker 的 DB 繫結。",
};
class CloudError extends Error { constructor(code, status) { super(TEXT[code] || `雲端出錯了${status ? `（${status}）` : ""}`); this.code = code; this.status = status; this.again = code === "offline" || status >= 500 || status === 429; } }
async function api(method, path, body) {
  let r;
  try { r = await fetch(CLOUD.replace(/\/$/, "") + path, { method, headers: cloud.token ? { Authorization: "Bearer " + cloud.token } : {}, body: body && JSON.stringify(body) }); }
  catch { throw new CloudError("offline"); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) forget();
  if (!r.ok) throw new CloudError(j.error, r.status);
  return j;
}

export async function cloudLogin(provider) {
  const verifier = b64(crypto.getRandomValues(new Uint8Array(32)));
  const ch = b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  const link = cloud.token ? (await api("POST", "/link")).ticket : "";
  write(TRY, { verifier, provider, at: Date.now() });
  location.assign(`${CLOUD.replace(/\/$/, "")}/login/${provider}?` + new URLSearchParams(link ? { ch, link } : { ch }));
}
/** 登入完成回到網站。回傳用哪個方式登入；不是登入回來就回傳 null */
export async function finishCloudLogin() {
  const q = new URLSearchParams(location.search), code = q.get("cloud"), error = q.get("cloud_error");
  if (!cloudOn || !(code || error)) return null;
  const t = read(TRY, null); write(TRY, null);
  history.replaceState(null, "", location.origin + location.pathname + location.hash);
  if (error) throw new CloudError(error);
  if (!t || Date.now() - t.at > 15 * 60e3) throw new CloudError("expired");
  const { token } = await api("POST", "/session", { code, verifier: t.verifier });
  forget(); cloud.token = token; cloud.accounts = (await api("GET", "/me")).accounts; save();
  return t.provider;
}
export async function cloudLogout() { try { await api("DELETE", "/session"); } catch {} forget(); }
export async function cloudErase() { await api("DELETE", "/me"); forget(); }

/* ---------- 合併 ---------- */
const newer = (a, b, at) => (b?.[at] || 0) > (a?.[at] || 0) ? b : a;
/** 每一類最早的幾次練習時間；跟 extra.js 的 TRAIN_N 一致 */
export const mergeTrained = (a = {}, b = {}) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].sort().map(k => [k, [...new Set([...(a[k] || []), ...(b[k] || [])])].sort((x, y) => x - y).slice(0, 5)]));
export const cleanTrained = t => Object.fromEntries(Object.entries(t && typeof t === "object" ? t : {}).filter(([, v]) => Array.isArray(v) && v.every(Number.isFinite)));
/** 兩份進度合成一份：每一題、每個帳號、每項設定各自取比較新的，順序不影響結果 */
export function mergeState(a, b) {
  if (!a || !b) return a || b;
  const card = (x, y) => {
    if (!x || !y) return x || y;
    const k = c => [c.u || 0, c.due || "", JSON.stringify(c)];
    const [p, q] = [k(x), k(y)]; for (let i = 0; i < 3; i++) if (p[i] !== q[i]) return p[i] > q[i] ? x : y;
    return x;
  };
  const union = (x = {}, y = {}, f = (m, n) => m ?? n) => Object.fromEntries([...new Set([...Object.keys(x), ...Object.keys(y)])].sort().map(k => [k, f(x[k], y[k])]));
  const uniq = l => [...new Map(l.map(v => [JSON.stringify(v), v])).values()];
  const acct = k => {
    const [ta, tb] = [a.accountsAt?.[k] || 0, b.accountsAt?.[k] || 0], [va, vb] = [a.accounts?.[k] || "", b.accounts?.[k] || ""];
    return ta !== tb ? (ta > tb ? va : vb) : [va, vb].sort().at(-1);
  };
  const late = (x, y) => !x?.d || (y?.d && y.d > x.d) ? y : !y?.d || x.d > y.d ? x : { ...x, ...y };
  // 看過哪些新對局：兩邊合起來，比較舊的那段都算看過
  const seenBoth = (p, q) => { if (!p?.since || !q?.since) return p?.since ? p : q?.since ? q : null; const since = p.since > q.since ? p.since : q.since, both = k => Object.fromEntries(Object.entries(union(p[k], q[k])).filter(([, t]) => t >= since)); return { since, seen: both("seen"), past: both("past") }; };
  const opt = newer(a, b, "optsAt"), rate = newer(a, b, "prateAt"), base = !a.user ? b : !b.user ? a : a.since !== b.since ? ((a.since || Infinity) < (b.since || Infinity) ? a : b) : a.user <= b.user ? a : b;
  return {
    v: 1, user: base.user, since: base.user ? base.since : 0,
    accounts: { chess: acct("chess"), lichess: acct("lichess") }, accountsAt: union(a.accountsAt, b.accountsAt, (m = 0, n = 0) => Math.max(m, n)),
    opts: opt.opts, optsAt: opt.optsAt || 0, prate: rate.prate ?? null, prateAt: rate.prateAt || 0, rates: union(a.rates, b.rates, (m, n) => !m || n?.u > m.u ? n : m),
    cards: union(a.cards, b.cards, card), log: union(a.log, b.log, (m = 0, n = 0) => Math.max(m, n)), extra: union(a.extra, b.extra),
    trained: mergeTrained(a.trained, b.trained),
    seen: uniq([...(a.seen || []), ...(b.seen || [])]).sort().slice(-4000), day: late(a.day, b.day) || {},
    look: seenBoth(a.look, b.look),
    scan: uniq([...(a.scan || []), ...(b.scan || [])]).sort((x, y) => (x[4] || 0) - (y[4] || 0) || String(x[0]).localeCompare(y[0])).slice(-60),
  };
}
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(n => [n, x[n]])) : x);
const same = (a, b) => canon(a) === canon(b);

/**
 * 同步一次。app 提供：
 *   state() 讀目前進度、apply(state) 寫回、games() 本機所有對局、addGames(list) 加入下載的對局
 */
export async function syncOnce(app) {
  for (let attempt = 0; attempt < 5; attempt++) {
    // 下載
    const states = [], fresh = []; let since = cloud.rev, after = "", stateRev = cloud.stateRev, rev, extra = [];
    for (;;) {
      const p = await api("GET", `/sync?since=${since}&after=${encodeURIComponent(after)}`);
      for (const d of p.docs) {
        let v; try { v = JSON.parse(d.body); } catch { continue; }
        if (d.key.startsWith("g:")) { fresh.push(v); cloud.up[v.id] = v.depth || 0; }
        else { states.push(v); if (d.key === "state") stateRev = d.rev; else extra.push(d.key); }
      }
      if (!p.more) { rev = p.rev; break; }
      const last = p.docs.at(-1); since = last.rev; after = last.key;
    }
    // 合併：這段沒有等待，期間不會漏掉新的作答
    const mine = app.state(), merged = states.reduce(mergeState, mine);
    if (!same(mine, merged)) await app.apply(merged);
    if (fresh.length) await app.addGames(fresh);
    cloud.rev = rev; cloud.stateRev = stateRev; save();
    // 上傳進度；別台剛好也寫入就重新合併
    const known = cloud.sent && !states.length ? cloud.sent : null, print = await hash(canon(merged));
    if (known !== print || extra.length) {
      const inCloud = states.length === 1 && !extra.length && same(states[0], merged);
      if (!inCloud) {
        try { const r = await api("PUT", "/sync", { base: stateRev, docs: [{ key: "state", body: JSON.stringify(merged) }], remove: extra }); cloud.stateRev = r.rev; if (r.rev === cloud.rev + 1) cloud.rev = r.rev; }
        catch (e) { if (e.status === 409) { if (attempt > 1) cloud.rev = 0; continue; } throw e; }
      }
      cloud.sent = print; save();
    }
    break;
  }
  // 上傳還沒上傳過的分析
  const todo = (await app.games()).filter(g => !(cloud.up[g.id] >= (g.depth || 0)));
  for (let i = 0; i < todo.length;) {
    const docs = []; let size = 0;
    while (i < todo.length && docs.length < 20) { const body = JSON.stringify(todo[i]); if (docs.length && size + body.length > 5e5) break; docs.push({ key: "g:" + todo[i].id.slice(-190), body }); size += body.length; cloud.up[todo[i].id] = todo[i].depth || 0; i++; }
    const r = await api("PUT", "/sync", { docs }); if (r.rev === cloud.rev + 1) cloud.rev = r.rev; save();
  }
  cloud.at = Date.now(); save();
}
const hash = async s => b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
