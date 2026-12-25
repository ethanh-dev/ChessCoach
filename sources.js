// 對局來源：chess.com（公開名稱）與 lichess（登入或公開名稱）
export const SITE = { chess: "chess.com", lichess: "lichess" };

async function get(url, site, opt) {
  let r;
  try { r = await fetch(url, opt); } catch { throw new Error(`連不到 ${site}。檢查網路後再試。`); }
  if (r.status === 404) throw new Error(`${site} 找不到這個名稱，檢查一下拼字。`);
  if (r.status === 429) throw new Error(`${site} 暫時限制抓取，過幾分鐘再試。`);
  if (!r.ok) throw new Error(`${site} 暫時沒有回應（${r.status}），過幾分鐘再試。`);
  return r;
}

/** 回傳最近的對局，新到舊：{ id, pgn, tclass, t, src, acct } */
export const fetchGames = {
  async chess(acct, { count, tclass, rated }) {
    const json = async u => (await get(u, SITE.chess)).json(), out = [];
    const { archives } = await json(`https://api.chess.com/pub/player/${encodeURIComponent(acct.toLowerCase())}/games/archives`);
    for (const url of archives.reverse()) {
      out.push(...(await json(url)).games
        .filter(g => g.rules === "chess" && g.pgn && (!rated || g.rated) && (tclass ? g.time_class === tclass : g.time_class !== "bullet"))
        .sort((a, b) => b.end_time - a.end_time)
        .map(g => ({ id: g.url, pgn: g.pgn, tclass: g.time_class, t: g.end_time * 1000, src: "chess", acct })));
      if (out.length >= count) break;
    }
    return out.slice(0, count);
  },
  async lichess(acct, { count, tclass, rated }) {
    const perf = { "": "blitz,rapid,classical,correspondence", rapid: "rapid,classical", blitz: "blitz", bullet: "bullet,ultraBullet", daily: "correspondence" }[tclass];
    const q = new URLSearchParams({ max: count, perfType: perf, clocks: true, opening: true, pgnInJson: true, finished: true });
    if (rated) q.set("rated", true);
    const text = await (await get(`https://lichess.org/api/games/user/${encodeURIComponent(acct)}?${q}`, SITE.lichess, { headers: { Accept: "application/x-ndjson" } })).text();
    return text.split("\n").filter(l => l.trim()).map(l => JSON.parse(l)).filter(g => g.variant === "standard" && g.pgn)
      .map(g => ({ id: "https://lichess.org/" + g.id, pgn: g.pgn, tclass: { correspondence: "daily", ultraBullet: "bullet" }[g.speed] || g.speed, t: g.lastMoveAt || g.createdAt, src: "lichess", acct }));
  },
};

/** 只抓一盤的棋譜，用來補舊對局缺的計時。抓不到回傳空字串 */
export async function fetchPgn(g) {
  try {
    if (g.src === "lichess") return await (await get(`https://lichess.org/game/export/${g.id.split("/").pop()}?clocks=true`, SITE.lichess, { headers: { Accept: "application/x-chess-pgn" } })).text();
    if (g.src && g.src !== "chess" || !/^https:\/\/www\.chess\.com\//.test(g.id) || !g.acct) return "";
    const [y, m] = g.date.split("-");
    return (await (await get(`https://api.chess.com/pub/player/${encodeURIComponent(g.acct.toLowerCase())}/games/${y}/${m}`, SITE.chess)).json()).games.find(x => x.url === g.id)?.pgn ?? null;
  } catch { return null; }
}

/* ---------- lichess 登入：OAuth 2 + PKCE，公開用戶端，不需要伺服器 ---------- */
const KEY = "cwa:lichess-login", CLIENT = "ethanh-dev-rechess";
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const home = () => location.origin + location.pathname;

export async function startLogin() {
  const verifier = random(), state = random();
  localStorage.setItem(KEY, JSON.stringify({ verifier, state, at: Date.now() }));
  const challenge = b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  location.assign("https://lichess.org/oauth?" + new URLSearchParams({ response_type: "code", client_id: CLIENT, redirect_uri: home(), code_challenge_method: "S256", code_challenge: challenge, state }));
}
/** 從 lichess 回來時換成帳號名稱。不是登入回來就回傳 null */
export async function finishLogin() {
  const q = new URLSearchParams(location.search);
  if (!q.has("state") || !(q.has("code") || q.has("error"))) return null;
  let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
  localStorage.removeItem(KEY);
  history.replaceState(null, "", home() + location.hash);  // 先把授權碼從網址清掉
  if (!saved || saved.state !== q.get("state") || Date.now() - saved.at > 15 * 60e3) throw new Error("這次 lichess 登入已失效，請再登入一次。");
  if (q.has("error")) throw new Error("你取消了 lichess 登入。");
  const r = await get("https://lichess.org/api/token", SITE.lichess, { method: "POST", body: new URLSearchParams({ grant_type: "authorization_code", code: q.get("code"), code_verifier: saved.verifier, redirect_uri: home(), client_id: CLIENT }) });
  const { access_token: token } = await r.json(), auth = { headers: { Authorization: "Bearer " + token } };
  try {
    const { username } = await (await get("https://lichess.org/api/account", SITE.lichess, auth)).json();
    if (!username) throw new Error("lichess 沒有回傳帳號名稱，請再試一次。");
    return username;
  } finally {
    // 對局是公開的，之後用不到權杖，馬上撤銷
    fetch("https://lichess.org/api/token", { method: "DELETE", ...auth }).catch(() => {});
  }
}
