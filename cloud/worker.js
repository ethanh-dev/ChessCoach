/**
 * 刻意練棋雲端同步。整份貼到 Cloudflare Worker 即可，資料表會自動建立。
 *
 * 需要的設定：
 *   D1 資料庫繫結  DB
 *   變數          GOOGLE_CLIENT_ID
 *   密鑰          GOOGLE_CLIENT_SECRET
 * 選填變數：APP_URL（網站網址）、MAX_USERS（最多幾個人能註冊，預設 20）
 *
 * 登入流程：網站產生一組隨機 verifier，只把它的雜湊帶過來。登入完成後給網站一次性代碼，
 * 必須同時拿出 verifier 才能換到登入憑證，所以代碼被看到也沒有用。
 */
const APP = "https://ethanh-dev.github.io/Rechess/";
const DAY = 864e5, SESSION_DAYS = 180, MAX_DOCS = 5000, MAX_BODY = 1_500_000;

const enc = new TextEncoder();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const sha = async s => b64(await crypto.subtle.digest("SHA-256", enc.encode(s)));

class Fail extends Error { constructor(status, code) { super(code); this.status = status; } }

/** 建資料表。只在資料表不存在時才跑：以前每次連線都先等它，而且結果共用，壞一次會連累後面所有連線 */
const setup = db => db.batch([
  "CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, rev INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS identities (provider TEXT, sub TEXT, user TEXT NOT NULL, name TEXT, PRIMARY KEY (provider, sub))",
  "CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS tickets (id TEXT PRIMARY KEY, kind TEXT NOT NULL, data TEXT NOT NULL, expires INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS docs (user TEXT, key TEXT, rev INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY (user, key))",
  "CREATE INDEX IF NOT EXISTS docs_rev ON docs (user, rev)",
].map(q => db.prepare(q)));
const wait = ms => new Promise(ok => setTimeout(ok, ms));

/* 一次性票券：登入狀態、登入代碼、連結帳號 */
async function putTicket(db, kind, data, ms) {
  const id = random();
  await db.batch([
    db.prepare("DELETE FROM tickets WHERE expires < ?").bind(Date.now()),
    db.prepare("INSERT INTO tickets VALUES (?, ?, ?, ?)").bind(await sha(id), kind, JSON.stringify(data), Date.now() + ms),
  ]);
  return id;
}
async function takeTicket(db, kind, id) {
  const r = await db.prepare("DELETE FROM tickets WHERE id = ? AND kind = ? RETURNING data, expires").bind(await sha(id || ""), kind).first();
  return r && r.expires > Date.now() ? JSON.parse(r.data) : null;
}

const PROVIDERS = {
  google: {
    url: (env, p) => "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, response_type: "code", scope: "openid email", redirect_uri: p.redirect, state: p.state, nonce: p.nonce, prompt: "select_account", code_challenge: p.challenge, code_challenge_method: "S256" }),
    async who(env, p) {
      const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, code: p.code, code_verifier: p.verifier, redirect_uri: p.redirect, grant_type: "authorization_code" }) });
      if (!r.ok) throw new Fail(502, "provider");
      // id_token 是直接用 HTTPS 從 Google 拿到的，核對內容即可
      const part = (await r.json()).id_token.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
      const t = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), c => c.charCodeAt(0))));
      if (t.aud !== env.GOOGLE_CLIENT_ID || !/^(https:\/\/)?accounts\.google\.com$/.test(t.iss) || t.exp * 1000 < Date.now() || t.nonce !== p.nonce || !t.sub) throw new Fail(502, "provider");
      return { sub: t.sub, name: t.email || "Google" };
    },
  },
  lichess: {
    url: (env, p) => "https://lichess.org/oauth?" + new URLSearchParams({ client_id: "ethanh-dev-rechess", response_type: "code", redirect_uri: p.redirect, state: p.state, code_challenge: p.challenge, code_challenge_method: "S256" }),
    async who(env, p) {
      const r = await fetch("https://lichess.org/api/token", { method: "POST", body: new URLSearchParams({ client_id: "ethanh-dev-rechess", code: p.code, code_verifier: p.verifier, redirect_uri: p.redirect, grant_type: "authorization_code" }) });
      if (!r.ok) throw new Fail(502, "provider");
      const h = { Authorization: "Bearer " + (await r.json()).access_token }, a = await fetch("https://lichess.org/api/account", { headers: h });
      const me = a.ok ? await a.json() : {};
      await fetch("https://lichess.org/api/token", { method: "DELETE", headers: h }).catch(() => {});  // 只需要名稱，用完就撤銷
      if (!me.id) throw new Fail(502, "provider");
      return { sub: me.id, name: me.username };
    },
  },
};

const redirectOf = (url, name) => `${url.origin}/callback/${name}`;
const back = (env, params) => Response.redirect((env.APP_URL || APP) + "?" + new URLSearchParams(params), 302);

async function login(env, url, name) {
  const provider = PROVIDERS[name], app = url.searchParams.get("ch") || "";
  if (!provider || !/^[\w-]{43}$/.test(app)) throw new Fail(400, "bad_request");
  if (name === "google" && !(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)) return back(env, { cloud_error: "google_setup" });
  const link = url.searchParams.get("link"), verifier = random(), nonce = random();
  const owner = link ? await takeTicket(env.DB, "link", link) : null;
  if (link && !owner) return back(env, { cloud_error: "expired" });
  const state = await putTicket(env.DB, "state", { name, app, verifier, nonce, user: owner?.user || null }, 10 * 60e3);
  return Response.redirect(provider.url(env, { redirect: redirectOf(url, name), state, nonce, challenge: await sha(verifier) }), 302);
}

async function callback(env, url, name) {
  const db = env.DB, s = await takeTicket(db, "state", url.searchParams.get("state"));
  if (!s || s.name !== name) return back(env, { cloud_error: "expired" });
  if (!url.searchParams.get("code")) return back(env, { cloud_error: "denied" });
  let me;
  try { me = await PROVIDERS[name].who(env, { ...s, code: url.searchParams.get("code"), redirect: redirectOf(url, name) }); }
  catch { return back(env, { cloud_error: "provider" }); }
  const known = await db.prepare("SELECT user FROM identities WHERE provider = ? AND sub = ?").bind(name, me.sub).first();
  let user = s.user || known?.user;
  if (!user) {
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM users").first();
    if (n >= (+env.MAX_USERS || 20)) return back(env, { cloud_error: "full" });
    user = crypto.randomUUID();
    await db.prepare("INSERT INTO users (id, created) VALUES (?, ?)").bind(user, Date.now()).run();
  }
  if (known && known.user !== user) await merge(db, known.user, user);
  await db.prepare("INSERT INTO identities VALUES (?, ?, ?, ?) ON CONFLICT (provider, sub) DO UPDATE SET user = excluded.user, name = excluded.name").bind(name, me.sub, user, me.name).run();
  return back(env, { cloud: await putTicket(db, "code", { user, app: s.app }, 2 * 60e3) });
}
/** 連結的帳號原本有自己的雲端資料：搬過來，練習進度交給網站合併 */
async function merge(db, from, to) {
  await db.batch([
    db.prepare("UPDATE users SET rev = rev + 1 WHERE id = ?").bind(to),
    db.prepare("INSERT OR IGNORE INTO docs SELECT ?1, CASE WHEN key = 'state' THEN 'state:' || ?2 ELSE key END, (SELECT rev FROM users WHERE id = ?1), body FROM docs WHERE user = ?2").bind(to, from),
    db.prepare("UPDATE identities SET user = ? WHERE user = ?").bind(to, from),
    db.prepare("DELETE FROM docs WHERE user = ?").bind(from),
    db.prepare("DELETE FROM sessions WHERE user = ?").bind(from),
    db.prepare("DELETE FROM users WHERE id = ?").bind(from),
  ]);
}

async function session(env, req) {
  const { code, verifier } = await req.json(), t = await takeTicket(env.DB, "code", code);
  if (!t || typeof verifier !== "string" || await sha(verifier) !== t.app) throw new Fail(400, "expired");
  const token = random();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires < ?").bind(Date.now()),
    env.DB.prepare("INSERT INTO sessions VALUES (?, ?, ?)").bind(await sha(token), t.user, Date.now() + SESSION_DAYS * DAY),
  ]);
  return { token };
}
async function auth(env, req) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer /, ""), hash = await sha(token);
  const s = token && await env.DB.prepare("SELECT user, expires FROM sessions WHERE hash = ?").bind(hash).first();
  if (!s || s.expires < Date.now()) throw new Fail(401, "signed_out");
  if (s.expires < Date.now() + (SESSION_DAYS - 30) * DAY) await env.DB.prepare("UPDATE sessions SET expires = ? WHERE hash = ?").bind(Date.now() + SESSION_DAYS * DAY, hash).run();
  return { user: s.user, hash };
}

/** 取 since 之後有變動的資料，一次最多 40 筆 */
async function pull(env, user, url) {
  const since = +url.searchParams.get("since") || 0, after = url.searchParams.get("after") || "";
  const [u, d] = await env.DB.batch([
    env.DB.prepare("SELECT rev FROM users WHERE id = ?").bind(user),
    env.DB.prepare("SELECT key, rev, body FROM docs WHERE user = ? AND (rev > ? OR (rev = ? AND key > ?)) ORDER BY rev, key LIMIT 41").bind(user, since, since, after || "\uffff"),
  ]);
  const docs = d.results.slice(0, 40);
  return { rev: u.results[0]?.rev || 0, more: d.results.length > 40, docs };
}
/** 寫入。帶 base 時，state 必須還是那個版本，否則回 409 請網站先合併 */
async function push(env, user, req) {
  const text = await req.text(); if (text.length > MAX_BODY) throw new Fail(413, "too_big");
  const { docs = [], remove = [], base } = JSON.parse(text), db = env.DB;
  const ok = k => typeof k === "string" && k.length < 200 && /^(state(:[\w-]+)?$|g:)/.test(k);
  if (!Array.isArray(docs) || !Array.isArray(remove) || docs.length > 40 || remove.length > 40 || !docs.every(d => ok(d.key) && typeof d.body === "string") || !remove.every(ok)) throw new Fail(400, "bad_request");
  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM docs WHERE user = ?").bind(user).first();
  if (n + docs.length > MAX_DOCS) throw new Fail(413, "full");
  // 檢查與寫入在同一個交易裡完成：base 不符時 rev 不會增加，後面的寫入也都不成立
  const free = base == null ? "1" : `COALESCE((SELECT rev FROM docs WHERE user = ?1 AND key = 'state'), 0) = ${Math.floor(+base) || 0}`;
  const mark = crypto.randomUUID(), won = "EXISTS (SELECT 1 FROM tickets WHERE id = ?2 AND kind = 'write')";
  const r = await db.batch([
    db.prepare(`INSERT INTO tickets SELECT ?2, 'write', ?1, 0 WHERE ${free}`).bind(user, mark),
    db.prepare(`UPDATE users SET rev = rev + 1 WHERE id = ?1 AND ${won}`).bind(user, mark),
    ...docs.map(d => db.prepare(`INSERT INTO docs SELECT ?1, ?3, (SELECT rev FROM users WHERE id = ?1), ?4 WHERE ${won} ON CONFLICT (user, key) DO UPDATE SET rev = excluded.rev, body = excluded.body`).bind(user, mark, d.key, d.body)),
    ...remove.map(k => db.prepare(`DELETE FROM docs WHERE user = ?1 AND key = ?3 AND ${won}`).bind(user, mark, k)),
    db.prepare("DELETE FROM tickets WHERE id = ?").bind(mark),
    db.prepare("SELECT rev FROM users WHERE id = ?").bind(user),
  ]);
  if (!r[0].meta.changes) throw new Fail(409, "conflict");
  return { rev: r.at(-1).results[0].rev };
}

export default {
  /** 資料表還沒建就建好再做一次；讀取遇到資料庫暫時出錯，等一下再試一次 */
  async fetch(req, env) {
    const spare = req.clone(), first = await handle(req, env);
    if (!first.crash) return first.res;
    if (/no such table/.test(first.crash)) await setup(env.DB).catch(() => {}); else if (req.method === "GET" && new URL(req.url).pathname === "/sync") await wait(150); else return first.res;
    return (await handle(spare, env)).res;
  },
};

async function handle(req, env) {
  const url = new URL(req.url), origin = new URL(env.APP_URL || APP).origin, path = url.pathname, route = req.method + " " + path;
  const cors = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE", "Access-Control-Max-Age": "86400", "Cache-Control": "no-store", Vary: "Origin" };
  if (req.method === "OPTIONS") return { res: new Response(null, { status: 204, headers: cors }) };
  try {
    if (!env.DB) throw new Fail(500, "no_database");
    if (route === "GET /") { await env.DB.prepare("SELECT 1 FROM users LIMIT 1").first(); return { res: Response.json({ app: "chess-weakness-cloud", database: true, google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET), redirect: redirectOf(url, "google") }, { headers: cors }) }; }
    let m;
    if (req.method === "GET" && (m = path.match(/^\/login\/(\w+)$/))) return { res: await login(env, url, m[1]) };
    if (req.method === "GET" && (m = path.match(/^\/callback\/(\w+)$/)) && PROVIDERS[m[1]]) return { res: await callback(env, url, m[1]) };
    let out;
    if (route === "POST /session") out = await session(env, req);
    else {
      const { user, hash } = await auth(env, req), db = env.DB;
      if (route === "GET /me") out = { accounts: (await db.prepare("SELECT provider, name FROM identities WHERE user = ?").bind(user).all()).results };
      else if (route === "POST /link") out = { ticket: await putTicket(db, "link", { user }, 2 * 60e3) };
      else if (route === "GET /sync") out = await pull(env, user, url);
      else if (route === "PUT /sync") out = await push(env, user, req);
      else if (route === "DELETE /session") { await db.prepare("DELETE FROM sessions WHERE hash = ?").bind(hash).run(); out = {}; }
      else if (route === "DELETE /me") { await db.batch(["docs", "sessions", "identities"].map(t => db.prepare(`DELETE FROM ${t} WHERE user = ?`).bind(user)).concat(db.prepare("DELETE FROM users WHERE id = ?").bind(user))); out = {}; }
      else throw new Fail(404, "not_found");
    }
    return { res: Response.json(out, { headers: cors }) };
  } catch (e) {
    const crash = e instanceof Fail ? "" : `${e?.message || e}`;
    if (crash) console.error(JSON.stringify({ route, crash, cause: `${e?.cause?.message || ""}` }));
    return { crash, res: Response.json({ error: crash ? "server" : e.message }, { status: e.status || 500, headers: cors }) };
  }
}
