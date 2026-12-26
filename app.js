// © 2026 Ethan，保留所有權利，見 LICENSE
import { play, wake, moveKind, setLoud, hasSilent } from "./sound.js";
import { feel, setFeel, canFeel, viaSwitch } from "./feel.js";
import { Chess } from "./chess.js";
import { Engine } from "./engine.js";
import { analyzeGame, replay, isGood, winp, uci, drillLine, isStale, CAT, PHASES, CLOCKS, SPENT, describe, removal, balance, classify, reclassify, RULES, clocksOf, plainer, phaseOf, NAME, VALUE, exchange } from "./analysis.js";
import { grade as rate, byLoss, sacrifice, trap, ideaArrows, threatArrows } from "./grade.js";
import { loadGames, saveGame, local } from "./store.js";
import { SITE, fetchPgn, fetchGames, startLogin, finishLogin } from "./sources.js";
import { cloudOn, cloud, cloudLogin, finishCloudLogin, cloudLogout, cloudErase, forget, syncOnce, mergeTrained, cleanTrained } from "./cloud.js";
import { Board, GREEN, RED, ORANGE, LIME, TONE, badgeIcon } from "./board.js";
import { TERMS, linkTerms } from "./glossary.js";
import { opening } from "./openinfo.js";
import { schedule, levelOf, intervalOf, scanSet, verified, openingLeaks, similar, angleOf, effect, TRAIN_N, lookInit, lookTrim, isNew, pickNews, stampOf } from "./extra.js";

const $ = s => document.querySelector(s), main = $("#main");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const squares = u => u ? [u.slice(0, 2), u.slice(2, 4)] : [];
const plain = s => esc(s).replace(/([兵馬象車后王])([a-h][1-8])/g, "$2 的$1").replace(/([\u4e00-\u9fff])([a-h][1-8])/g, "$1 $2");
const pct = x => Math.round(x * 100) + "%";
const opts = { count: 50, tclass: "", depth: 12, daily: 15, sound: true, haptic: true, rated: false, ...local.get("cwa3:opts", {}) };
const saveOpts = () => { local.set("cwa3:optsAt", Date.now()); local.set("cwa3:opts", opts); };
// user 是這份進度的代號（第一個連接的名稱），accounts 是目前連接的帳號
let user = local.get("cwa:user", ""), accounts = local.get("cwa3:accounts", null) || { chess: user, lichess: "" }, games = [], page = "today", board = null;

/* ---------- 聲音 ---------- */
if (opts.loud === false) setLoud(false);
// iPhone 要等手指放開才算「使用者動作」，所以按下和放開都喚醒
for (const k of ["pointerdown", "touchend", "click"]) addEventListener(k, () => { if (opts.sound) wake(); }, true);
/** 答題結果；晚一點點響，才不會蓋掉落子聲 */
function beep(kind, delay = .16) {
  feel(kind, delay);
  if (opts.sound) play(kind, delay);
}
const moveSound = m => { if (opts.sound && m) play(moveKind(m)); };
const moveFeel = m => { moveSound(m); feel(moveKind(m)); };  // 真的下了一步，不是在翻看走法
setFeel(() => opts.haptic);

/* ---------- 引擎（作答與對弈用） ---------- */
let judge;
const ask = async (fen, depth, two) => {
  const c = new Chess(fen);
  if (c.isCheckmate()) return { cp: 0, mate: -1, pv: [] };
  if (c.isDraw()) return { cp: 0, mate: null, pv: [] };
  if (!judge || judge.dead) judge = new Engine();
  return judge.analyse(fen, depth, two);
};

/* ---------- 同步 ---------- */
let skipped = new Set(), stored = 0, allGames = [];
async function load(name) {
  const all = await loadGames(name); stored = all.length; allGames = all.filter(g => !g.skip);
  skipped = new Set(all.filter(g => g.skip).map(g => g.id)); games = all.filter(g => !g.skip && visible(g));
  for (const g of games) for (const m of g.mistakes) if (m.cats[0] !== "stale" && !m.ref.length && isStale(replay(m.fen, [m.played])[0].after)) { m.cats = ["stale"]; m.why = "這步之後對手無路可走，變成和棋。"; }
  sortGames();
}
/** 判斷規則更新過：用存好的走法重寫舊失誤的類型和說明，趁空檔一盤一盤做，不用重新分析 */
let tidy = false;
async function refresh() {
  const list = games.filter(g => g.rules !== RULES); if (tidy || !list.length) return; tidy = true; let t = performance.now();
  for (const g of list) {
    if (g.mistakes.length) { const mv = replay(g.start, g.uci.slice(0, Math.max(...g.mistakes.map(m => m.ply)))); for (const m of g.mistakes) try { reclassify(m, mv[m.ply - 1]); } catch {} }
    g.rules = RULES; await saveGame(user, g);
    if (performance.now() - t > 30) { await new Promise(k => setTimeout(k, 20)); t = performance.now(); }
  }
  tidy = false; if (games.some(g => g.rules !== RULES)) return refresh(); if (page === "report") render();
}
// 手指還按著時先不重畫，免得按鈕換掉而沒反應
let pressing = false;
addEventListener("pointerdown", () => pressing = true, true);
for (const k of ["pointerup", "pointercancel"]) addEventListener(k, () => setTimeout(() => pressing = false), true);
let job = null, note = "", noteBad = false, fresh = null;
function say(text, bad = false) {
  note = text; noteBad = bad;
  document.querySelectorAll(".sync-text").forEach(e => { e.textContent = text; e.classList.toggle("err", bad); });
  document.querySelectorAll(".sync-bar").forEach(e => { e.hidden = !job?.total; if (job?.total) e.value = job.done / job.total; });
  document.querySelectorAll("[data-act=sync]").forEach(e => e.disabled = !!job);
  $(".sync").classList.toggle("busy", !!job);
  $(".side-foot").hidden = !sources().length;
  $(".accts").innerHTML = acctLine();
}
const sources = () => Object.entries(accounts).filter(([, name]) => name);
const cloudLine = () => cloudOn ? `<div><span>雲端</span>${cloud.token ? `<b class="cloud-text">${esc(cloudText())}</b>` : `<a href="#settings">登入</a>`}</div>` : "";
const HOME = { chess: "https://www.chess.com/", lichess: "https://lichess.org/" };
const siteLink = k => `<a class="site" href="${HOME[k]}" target="_blank" rel="noopener">${SITE[k]}</a>`;
const acctLine = () => Object.keys(SITE).map(k => accounts[k] ? `<div>${siteLink(k)}<b>${esc(accounts[k])}</b></div>` : `<div>${siteLink(k)}<a href="#settings">連接</a></div>`).join("") + cloudLine();
const visible = g => { const src = g.src || "chess"; return src === "pgn" || (accounts[src] || "").toLowerCase() === (g.acct || user).toLowerCase(); };
/** 連接或中斷一個來源。中斷後那邊的對局只是隱藏，重新連接就會回來 */
async function connect(change) {
  const at = { ...local.get("cwa3:accountsAt", {}) }; for (const k in change) if (change[k] !== accounts[k]) at[k] = Date.now();
  local.set("cwa3:accountsAt", at);
  accounts = { ...accounts, ...change }; local.set("cwa3:accounts", accounts);
  // 還沒有任何資料時，打錯名稱重打不會留下錯的代號
  const name = Object.values(change).find(Boolean);
  if (name && (!user || (!stored && !Object.keys(progress().cards).length))) { user = name; local.set("cwa:user", user); }
  if (user) await load(user);
  queue = null; drill = null; G = null; fresh = null; const gone = Object.keys(change).some(k => !change[k]) && !games.length && allGames.length; say(gone ? `已中斷。${allGames.length} 盤分析還留在這台裝置，填回名稱就會出現。` : ""); render();
}
const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36) + s.length; };
const splitPgn = t => t.trim().split(/\r?\n\s*\r?\n(?=\[Event )/).filter(Boolean)
  .map(pgn => ({ pgn, tclass: "", t: 0, src: "pgn", id: pgn.match(/\[Link "([^"]+)"/)?.[1] || hash(pgn) }));
const sortGames = () => { games.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)); refresh(); };

async function sync({ name = "", pgn = "", auto = false } = {}) {
  if (job || (!pgn && !sources().length)) return;
  const me = job = { engines: [], stopped: false, done: 0, total: 0 };
  let lock, warn = "";
  try {
    say("正在抓對局…");
    let list = [];
    if (pgn) {
      list = splitPgn(pgn).map(g => ({ ...g, acct: name }));
      if (!user) { user = name; local.set("cwa:user", user); }
    } else {
      // 兩邊同時抓，其中一邊失敗不影響另一邊
      const got = await Promise.allSettled(sources().map(([src, acct]) => fetchGames[src](acct, opts)));
      list = got.flatMap(x => x.value || []).sort((a, b) => b.t - a.t);
      const bad = got.filter(x => x.status === "rejected").map(x => x.reason);
      if (bad.length === got.length) throw bad[0];
      warn = bad[0]?.message || "";
    }
    if (!list.length) throw new Error(warn || "沒有符合條件的對局，到設定換個時制試試。");
    navigator.storage?.persist?.().catch(() => {});
    const had = new Map(games.map(g => [g.id, g.depth || 0]));
    // 以前分析的對局沒有存計時，棋譜剛好抓到了就補上，不用重算
    const plain = new Map(games.filter(g => !g.clk).map(g => [g.id, g])); for (const x of list) { const g = plain.get(x.id); if (g) { Object.assign(g, clocksOf(x.pgn, g.uci.length)); await saveGame(user, g); } }
    const todo = list.filter(g => !skipped.has(g.id) && (had.get(g.id) || 0) < opts.depth), first = !games.length;
    me.total = todo.length;
    let next = 0, failed = 0, fatal = null; const added = [];
    if (todo.length) lock = await navigator.wakeLock?.request("screen").catch(() => null);
    const refresh = () => { if (pressing) return void setTimeout(refresh, 250); if (page === "today" || (first && page === "report")) render(); };
    say(todo.length ? `分析中 0/${todo.length}` : "已是最新"); refresh();
    const work = async () => {
      let engine;
      while (next < todo.length && !me.stopped && !fatal) {
        const item = todo[next++];
        try {
          if (!engine) { engine = new Engine(); me.engines.push(engine); await engine.ready; }
          const r = await analyzeGame(engine, item.pgn, item.acct, opts.depth, item.tclass);
          if (me.stopped) return;
          if (r) {
            Object.assign(r, { id: item.id, src: item.src, acct: item.acct }); await saveGame(user, r);
            games = games.filter(g => g.id !== r.id); games.push(r); sortGames(); allGames = allGames.filter(g => g.id !== r.id); allGames.push(r);
            if (!had.has(r.id)) { added.push(r); (me.fresh ||= new Set()).add(r.id); }
          } else { failed++; if (!pgn) skipped.add(item.id); if (!pgn) await saveGame(user, { id: item.id, skip: true }); }
        } catch (err) {
          if (me.stopped) return;
          if (engine?.dead) { fatal = new Error(`引擎沒有啟動（${engine.dead}）。確認 sf.js 和 sf.wasm 都已上傳。`); return; }
          console.warn(err); failed++;
        }
        me.done++; say(`分析中 ${me.done}/${todo.length}`); refresh();
      }
    };
    const phone = /Android|iPhone|iPad/.test(navigator.userAgent);
    await Promise.all(Array.from({ length: Math.min(phone ? 2 : 4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1), todo.length) }, work));
    if (fatal) throw fatal;
    if (!games.length) throw new Error(me.stopped ? "已停止" : pgn ? `棋譜裡找不到「${name}」下的棋，檢查名稱是否一致。` : "這些對局都太短或無法讀取。");
    if (added.length && !first) fresh = { games: added.length, mistakes: added.reduce((s, g) => s + g.mistakes.length, 0) };
    if (added.length && page !== "drill") queue = null;
    local.set("cwa3:synced", Date.now()); cloudSoon(500);
    job = null;
    if (pgn && !added.length && failed === todo.length && failed) throw new Error("沒有讀到棋局。請貼上完整的 PGN，並確認名稱跟棋譜裡的一樣。");
    say(me.stopped ? "已停止，分析完的都有保留" : `已同步，共 ${games.length} 盤` + (failed ? `（${failed} 盤太短或無法讀取，已略過）` : "") + (warn ? `。但是 ${warn}` : ""), !!warn);
  } catch (err) {
    job = null; say(auto && games.length ? "這次沒同步成功：" + err.message : err.message, true);
  } finally {
    me.engines.forEach(e => e.stop()); lock?.release().catch(() => {});
    if (page === "today" || page === "report" || page === "games" && !G) render();
  }
}

/* ---------- 題庫與進度 ---------- */
const pkey = () => "cwa:progress:" + user.toLowerCase();
const progress = () => ({ cards: {}, log: {}, ...local.get(pkey(), {}) });
const xkey = () => "cwa3:extra:" + user.toLowerCase(), extras = () => local.get(xkey(), {});
const day = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv"); };
/** 還沒做的和答錯要重考的分開數，不然做了幾題數字都不會少 */
const leftOf = q => { const again = q.filter(p => p.retry).length; return [q.length - again, again]; };
let queue = null, total = 0, filter = "", drill = null, setName = "";

const allMistakes = () => games.flatMap(g => g.mistakes.map(m => ({ ...m, g })));
const posKey = f => f.split(" ").slice(0, 4).join(" ");
function puzzles() {
  const s = progress(), seen = new Set();
  return [...allMistakes(), ...Object.values(extras())].filter(m => (m.ext || m.wb >= .2) && !s.cards[m.fen]?.off && !seen.has(posKey(m.fen)) && seen.add(posKey(m.fen)));
}
const match = (m, f = filter) => {
  if (!f) return true;
  if (!m.g && !/^(cat|x)/.test(f)) return false;
  const i = f.indexOf(":"), k = f.slice(0, i), v = f.slice(i + 1);
  return k === "cat" ? m.cats[0] === v : k === "phase" ? m.phase === v : k === "clock" ? m.clock === v : k === "spent" ? m.spent === v
    : k === "op" ? m.g.color + "｜" + m.g.opening === v : k === "game" ? m.g.id === v : true;
};
/** 每一類開始練的時間：記最早幾次作答，第 TRAIN_N 次才算開始 */
function train(cats, n = 1) {
  const t = { ...local.get("cwa3:trained", {}) }; let hit = false;
  for (const c of cats) if (c !== "other" && (t[c]?.length || 0) < TRAIN_N) { t[c] = [...(t[c] || []), ...Array.from({ length: n }, (_, i) => Date.now() + i)].slice(0, TRAIN_N); hit = true; }
  if (hit) local.set("cwa3:trained", t);
}
const effects = () => new Map(Object.entries(local.get("cwa3:trained", {})).filter(([c, v]) => CAT[c] && v.length >= TRAIN_N).map(([c, v]) => [c, effect(games, c, v[TRAIN_N - 1])]));
/** 實戰已經變少的少出一點，變多的多出一點 */
const PUSH = { better: .5, worse: 1.5 };
/** 決定練什麼只看最近 30 盤，改掉的老毛病才會退場 */
const RECENT = 30, recentMistakes = () => games.slice(0, RECENT).flatMap(g => g.mistakes);
const share = () => { const c = {}, all = recentMistakes(); for (const m of all) c[m.cats[0]] = (c[m.cats[0]] || 0) + 1 / all.length; return c; };
function plan(extra = 0) {
  const s = progress(), t = day(), pool = puzzles().filter(m => match(m)), w = share(), eff = effects(), age = new Map(games.map((g, i) => [g.id, i / games.length]));
  const due = pool.filter(p => s.cards[p.fen]?.due <= t).sort((a, b) => s.cards[a.fen].due.localeCompare(s.cards[b.fen].due));
  // 新題：常犯的類型、失分多的、最近下的優先；無法歸類的排後面
  const rank = m => (m.cats[0] === "other" ? 0 : (w[m.cats[0]] || 0) * (PUSH[eff.get(m.cats[0])?.state] || 1)) * 1.5 + (m.drop || .3) - (age.get(m.g?.id) ?? 0) * .4;
  const fresh = pool.filter(p => !s.cards[p.fen]).sort((a, b) => rank(b) - rank(a));
  // log 記今天做過幾題（新題和到期的複習都算），做完一題額度就少一題，不會又補回來
  const room = extra || (filter ? opts.daily : Math.max(0, opts.daily - (s.log[t] || 0) - due.length));
  return [...due, ...fresh.slice(0, room)];
}
function startDrill(f = "", extra = 0) { setName = ""; filter = f; session("filter", f); queue = plan(extra);
  if (f && !queue.length && !extra) queue = puzzles().filter(m => match(m)).slice(0, opts.daily);  // 今天都練過了，還是可以再練
  total = queue.length; drill = null; go("drill"); }

/* ---------- 今天 ---------- */
const topCats = (list = allMistakes()) => { const c = new Map(); for (const m of list) c.set(m.cats[0], (c.get(m.cats[0]) || 0) + 1); return [...c].sort((a, b) => b[1] - a[1]); };
/** 一盤真正會出題的失誤有幾個：早就輸定的局面和已經移除的不算 */
let todoMap = null; const todo = g => { if (!todoMap) { todoMap = new Map(); for (const p of puzzles()) if (p.g?.id) todoMap.set(p.g.id, (todoMap.get(p.g.id) || 0) + 1); setTimeout(() => todoMap = null); } return todoMap.get(g.id) || 0; };
/** 看過哪些新對局。第一次匯入還在跑的時候先不記 */
function look() { let l = local.get("cwa3:look", null); if (!l?.since && games.length && !job) { l = lookInit(games); local.set("cwa3:look", l); } return l?.since ? l : null; }
const news = () => pickNews(games, look(), steep, job?.fresh);
/** 打開過一盤就算看過；看的是首頁那盤，這一批就不再擋在首頁 */
function saw(g) {
  const l = look(); if (!isNew(g, l)) return; const n = news();
  if (n?.g.id === g.id) for (const x of n.batch) l.past[x.id] = stampOf(x);
  l.seen[g.id] = stampOf(g); local.set("cwa3:look", lookTrim(l, games));
}
const nth = m => +m.fen.split(" ")[5];
/** 首頁的新對局：標題、一句話、按鈕要開哪裡、棋盤畫什麼 */
function newsStep(n) {
  const { g, top, batch, cause } = n, who = `${{ 負: "輸給 ", 勝: "贏了 ", 和: "和棋，對 " }[g.result] || "對 "}${esc(g.opp)}`, id = `data-act="open" data-id="${esc(g.id)}"`, more = batch.length - 1;
  const end = top ? null : replay(g.start, g.uci).at(-1);
  return { act: "news", pc: "k", title: top ? "最新失誤" : "最新對局", go: top ? "看這一步" : "看回顧", open: top ? `${id} data-ply="${top.m.ply + 1}"` : id,
    text: top ? `${who}，第 ${nth(top.m)} 手 ${esc(top.m.playedSan)}，勝率從 ${odds(top.before)} 掉到 ${odds(top.after)}` : `${who}，沒有明顯的大失誤`,
    peek: top ? { fen: top.m.fen, last: top.m.last, me: g.me, arrow: top.m.played } : { fen: end.after, last: uci(end), me: g.me },
    foot: `${cause ? `<p class="cause"><span>這 ${batch.length} 盤有 ${cause.n} 盤出現「${CAT[cause.cat][0]}」</span><button data-act="filter" data-f="cat:${cause.cat}">練這一類</button></p>` : ""}<p class="rest">${more ? `<a href="#games">還有 ${more} 盤新對局</a>` : "<span></span>"}<button class="plain" data-act="news-skip">先不看</button></p>` };
}
const YEAR = new Date().getFullYear() + "-", dateText = d => d.startsWith(YEAR) ? `<span class="yr">${YEAR}</span>${esc(d.slice(5))}` : esc(d);
const gameRow = g => `<button class="game" data-act="open" data-id="${esc(g.id)}"><span class="res ${g.result}">${g.result}</span><span>${esc(g.opp)}${g.oppElo ? ` (${g.oppElo})` : ""}${isNew(g, local.get("cwa3:look", null)) ? `<b class="new">新</b>` : ""}<small>${sources().length > 1 ? `<span>${SITE[g.src || "chess"] || "PGN"}</span>` : ""}<span>${dateText(g.date)}</span><span>執${g.color}</span><span>${esc(opName(g.opening))}</span></small></span><span class="${todo(g) ? "" : "mute"}">${todo(g) ? todo(g) + " 題可練習" : "沒有練習題"}</span></button>`;
const syncLine = () => `<p class="mute sync-text${noteBad ? " err" : ""}" role="status">${esc(note)}</p><progress class="sync-bar" max="1" value="${job?.total ? job.done / job.total : 0}"${job?.total ? "" : " hidden"}></progress>`;

function today() {
  if (!games.length) return `<div class="page"><div class="card hero"><h1>找出你一直輸棋的原因</h1>
    <p>分析你最近 ${opts.count} 盤棋，把失誤變成每天的練習題。只讀公開對局。chess.com 和 lichess 可以都連。</p>
${cloudOn ? (cloud.token ? `<p>已登入雲端，填上你的帳號就能開始。</p>` : `<div class="row" style="margin-top:0"><button class="lichess big" data-act="cloud-login" data-with="google">用 Google 登入</button><button class="lichess big" data-act="cloud-login" data-with="lichess">用 lichess 登入</button></div><p class="mute" style="margin:10px 0 0">登入後，手機和電腦的進度會自動同步。</p>`) : `<button class="lichess big" data-act="login"${job ? " disabled" : ""}>用 lichess 登入</button>`}
    <div class="or">或</div>
    <form data-form="chess"><label>chess.com 名稱<input name="user" value="${esc(accounts.chess)}" autocomplete="off" autocapitalize="off" spellcheck="false" required></label>
    <div class="row"><button class="primary big"${job ? " disabled" : ""}>${job ? "分析中" : "分析我的對局"}</button>${job ? `<button type="button" data-act="stop">停止</button>` : ""}</div></form>
    ${syncLine()}${job ? `<p class="mute">第一次要幾分鐘，這個畫面要開著。有結果就會先顯示。</p>` : ""}<p class="mute" style="margin:18px 0 0">${NOT_AFFILIATED}<a href="#privacy">隱私權說明</a></p></div>${job ? "" : installCard()}</div>`;
  const s = progress(), keep = filter; filter = "";
  if (job && !drill && !keep && !setName) queue = null;  // 分析中題庫一直在增加，重新排
  if (!queue && !keep && !setName) { queue = plan(); total = queue.length; }
  const list = queue?.length && !keep && !setName ? queue : plan(), n = list.length; filter = keep;
  const pool = puzzles(), known = pool.filter(p => levelOf(s.cards[p.fen]) >= 4).length, t = dayState(), focus = focusCat();
  const topic = topicOf(focus), part = local.get("cwa3:fresh", null), leftN = part?.day === day() && part.list.length ? part.list.length : 10;
  const steps = [
    { done: !n, name: "複習失誤", act: "drill", pc: "p", n: leftOf(list)[0] || n, title: list[0]?.ext === "lichess" ? "這一題，你答錯過" : "這一步，你走錯過", text: n ? `輪到${list[0].fen.split(" ")[1] === "w" ? "白" : "黑"}方，${leftOf(list)[0] ? `複習 ${leftOf(list)[0]} 題` : ""}${leftOf(list)[1] ? `${leftOf(list)[0] ? "，" : ""}重考 ${leftOf(list)[1]} 題` : ""}` : "", hint: "你走錯過的局面，再走一次。", go: "從這一題開始" },
    { done: t.scan, name: "威脅掃描", act: "scan", pc: "b", n: 10, title: "接著做威脅掃描", text: "10 題，練習一眼看出哪些子有危險。", hint: "一眼看出哪些子有危險。", go: "開始掃描" },
    { done: t.fresh, name: "弱點特訓", act: "fresh", pc: "n", n: leftN, title: "最後做弱點特訓", text: `${leftN} 題新題，專練你最近最常錯的「${topic}」。`, hint: `專練「${topic}」。`, go: "開始特訓" },
  ], fresh1 = news(), at = fresh1 ? newsStep(fresh1) : steps.find(x => !x.done), last = games.find(g => g.mistakes.length), first = list[0] || pool[0], pick = (f, skip) => pool.find(p => p.fen !== skip && f(p)) || pool[0];
  // 小棋盤是示意：掃描放一個送子的局面，特訓放一個同類失誤
  const scanP = pick(p => SAFETY.includes(p.cats?.[0]), first?.fen), show = { drill: first, scan: scanP, fresh: pick(p => p.cats?.[0] === focus && p.fen !== scanP?.fen, first?.fen), end: last && pool.find(p => p.g?.id === last.id) || pool[0] };
  previews = [["#peek", show[at?.act || "end"]], ...steps.filter(x => x !== at).map(x => [`#mini-${x.act}`, show[x.act]])];
  if (at?.peek) previews[0][1] = at.peek;
  const main = previews[0][1], act = at?.open ? at.open : at ? `data-act="${at.act}"` : last ? `data-act="open" data-id="${esc(last.id)}"` : "";
  return `<div class="page wide"><div class="day">
      <section class="prime${main ? "" : " bare"}${at?.foot ? ` news${at.foot.includes("cause") ? " two" : ""}` : ""}">
        <header>${tile(at?.pc || "k")}<div><h1>${at ? at.title : "今天的訓練完成了"}</h1><p>${at ? at.text : "去下一盤棋，新的失誤會自動排進來。"}</p></div></header>
        ${main ? `<div class="stage" ${act}><div id="peek" role="img" aria-label="${at?.peek ? "這盤的局面" : at?.act === "drill" ? "第一題的局面" : "示意局面"}"></div></div>` : ""}
        <div class="go">${act ? `<button class="primary big" ${act}>${at ? at.go : "看最近一盤的失誤"}</button>` : ""}${at?.foot || ""}<p class="mute" id="busy" role="status"></p></div>
      </section>
      <ol class="rack" aria-label="其他訓練">${steps.filter(x => x !== at).map(x => `<li class="step${x.done ? " done" : ""}"><button data-act="${x.act}"${x.act === "drill" && !n ? " disabled" : ""}>
        ${show[x.act] ? `<span class="mini"><span id="mini-${x.act}" aria-hidden="true"></span></span>` : ""}<span class="what">${tile(x.pc)}<span><b>${x.name}</b><span class="n">${x.done ? "✓ 完成" : x.n + " 題"}</span></span></span><span class="hint">${x.done ? (x.act === "drill" ? "今天的都複習完了。" : "想多練可以再做一次。") : x.hint}</span><span class="do">${x.done ? (x.act === "drill" ? "明天再來" : "再做一次") : x.go}</span></button></li>`).join("")}</ol>
      <section class="card recent"><h2>最近的對局</h2><div class="accts wide">${acctLine()}</div>${games.slice(0, 5).map(gameRow).join("")}
        <div class="row"><button data-act="sync"${job ? " disabled" : ""}>抓新對局</button>${job ? `<button data-act="stop">停止</button>` : ""}</div>${syncLine()}</section></div>
    <div class="cards">${fresh && !fresh1 ? `<div class="card"><h2>新對局 ${fresh.games} 盤，找到 ${fresh.mistakes} 個失誤</h2><p class="mute" style="margin:0">已經排進複習。</p></div>` : ""}
    ${installCard()}
    <div class="card memo">${memoCard(pool, s, known)}${scanTrend()}</div></div></div>`;
}
/** 題目從哪來、練到哪裡、下次什麼時候考、進度存在哪 */
function memoCard(pool, s, known) {
  const own = pool.filter(p => !p.ext).length, ext = pool.length - own, going = pool.filter(p => s.cards[p.fen]).length - known, rest = pool.length - known - going;
  const due = n => pool.filter(p => { const d = s.cards[p.fen]?.due; return d && d > day() && d <= day(n); }).length, a = due(1), b = due(7) - a;
  const w = n => pool.length ? n / pool.length * 100 : 0;
  return `<h2>記住了多少</h2><p class="mute">一共 ${pool.length} 題：你 ${games.length} 盤棋裡走錯的 ${own} 步${ext ? `，加上特訓和開局答錯過的 ${ext} 題` : ""}。</p>
    <div class="track"><div style="width:${w(known)}%"></div><div class="going" style="width:${w(going)}%"></div></div>
    <p class="keys"><span class="k-known">已熟練 <b>${known}</b></span><span class="k-going">練習中 <b>${going}</b></span><span>還沒練 <b>${rest}</b></span></p>
    <p class="mute">答對的題會隔越來越久再考，間隔拉到 14 天以上就算熟練；答錯的隔天再考。${a || b ? `<br>已排好的複習：${[a ? `明天 ${a} 題` : "", b ? `接下來一週 ${b} 題` : ""].filter(Boolean).join("，")}。` : ""}${cloudOn ? `<br>${cloud.token ? "進度存在這台裝置，也會同步到雲端。" : `進度只存在這台裝置。<a href="#settings">登入</a>後會同步到雲端。`}` : ""}</p>`;
}
/** 訓練的代表色：複習紅、掃描綠、特訓藍 */
const tile = pc => `<span class="tile t-${pc}" aria-hidden="true"><i class="pc-w${pc}"></i></span>`;
let previews = [];
/** 今天頁的棋盤只是預覽，點下去就開始 */
function drawPeek() {
  for (const [id, p] of previews) { const el = $(id); if (el && p) new Board(el, { orient: p.me || p.fen.split(" ")[1] }).set(p.fen, { marks: squares(p.last), arrows: p.arrow ? [[p.arrow, RED]] : [] }); }
}
const dayState = () => { const d = local.get("cwa3:day", {}); return d.d === day() ? d : { d: day() }; };
const markDay = k => local.set("cwa3:day", { ...dayState(), [k]: true });
/** 弱點特訓的主題：最常犯、而且能靠戰術題練的類型 */
const focusCat = () => { const eff = effects(), top = topCats(recentMistakes()).filter(([c]) => c !== "other" && c !== "stale").map(([c, n]) => [c, n * (PUSH[eff.get(c)?.state] || 1)]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(c => c[0]); return top[new Date().getDate() % (top.length || 1)] || "m:hang"; };

/* ---------- 弱點特訓 ---------- */
/** 解題程度：起點依對局等級分估計，之後每題依對錯微調，難度會自己跟上 */
const puzzleRating = () => local.get("cwa3:prate", null) ?? Math.max(600, Math.min(2400, (g => g ? g.elo + (g.src === "lichess" ? 0 : 300) : 900)(games.find(g => g.elo))));
function ratePuzzle(rating, score) {
  const me = puzzleRating(), expect = 1 / (1 + 10 ** ((rating - me) / 400));
  local.set("cwa3:prateAt", Date.now()); local.set("cwa3:prate", Math.round(Math.max(400, Math.min(2800, me + 40 * (score - expect)))));
}
/** 抓 10 題：先抓最常錯的主題，不夠再換難度、換第二常錯的主題。做過的題才算看過，沒做完可以接著做 */
async function startFresh(btn) {
  const left = local.get("cwa3:fresh", null);
  if (left?.day === day() && left.list.length) return openFresh(left);
  if (startFresh.on) return; startFresh.on = true;
  const el = $("#busy"), tag = btn?.querySelector(".n"), old = tag?.textContent; if (el) { el.textContent = "正在抓題目…"; el.classList.remove("err"); } if (tag) tag.textContent = "抓題中…";
  try {
    const seen = new Set(local.get("cwa3:seen", [])), mine = puzzleRating(), focus = focusCat(), L = ["easiest", "easier", "normal", "harder", "hardest"], lv = Math.max(0, Math.min(4, Math.round((mine - 900) / 300)));
    const near = lv ? lv - 1 : 1, others = [...new Set(topCats(recentMistakes()).map(c => angleOf(c[0])))].filter(a => a !== angleOf(focus));
    const tries = [[angleOf(focus), lv], [angleOf(focus), near], ...[...others, "fork"].slice(0, 2).map(a => [a, lv])], list = [], extra = []; let fail = null;
    for (const [angle, l] of tries) {
      try { for (const p of await similar(angle, L[l])) if (![...list, ...extra].some(q => q.id === p.id)) (seen.has(p.id) ? extra : list).push(p); } catch (err) { fail = err; break; }
      if (list.length >= 10) break;
    }
    if (!list.length && !extra.length) throw fail || new Error("這次沒有抓到題目，稍後再試。");
    const pick = [...list.sort((a, b) => Math.abs(a.rating - mine) - Math.abs(b.rating - mine)), ...extra].slice(0, 10).sort((a, b) => a.rating - b.rating);
    const f = { day: day(), topic: topicOf(focus), n: pick.length, old: pick.some(p => seen.has(p.id)), list: pick }; local.set("cwa3:fresh", f);
    if (page === "today") openFresh(f);
  } catch (err) { if (tag) tag.textContent = old; if (el) { el.textContent = err.message; el.classList.add("err"); } }
  finally { startFresh.on = false; }
}
function openFresh(f) { filter = ""; setName = "弱點特訓"; queue = [...f.list]; total = f.n; drill = null; go("drill"); }
/** 做完一題（不管對錯）就從今天這組拿掉，並記成看過 */
function doneFresh(p) {
  if (!p.id || setName !== "弱點特訓") return;
  const f = local.get("cwa3:fresh", null), seen = local.get("cwa3:seen", []);
  if (f) { f.list = f.list.filter(q => q.id !== p.id); local.set("cwa3:fresh", f); if (!f.list.length) markDay("fresh"); }
  if (!seen.includes(p.id)) local.set("cwa3:seen", [...seen, p.id].slice(-1500));
}
const topicOf = c => CAT[c][0].replace(/^(錯過|漏吃)/, m => m === "錯過" ? "" : "吃");

/* ---------- 威脅掃描 ---------- */
let S = null;
const SCAN_N = 10, SAFETY = ["into", "left", "m:hang"];
function newScan() {
  const me = S = { list: [], i: 0, picks: [], shown: false, right: 0, t0: Date.now(), ms: 0, filling: true, err: "" };
  // 每題都先用引擎核對過才出；做題時在背景準備後面的題目
  (async () => {
    const seen = new Set();
    for (let round = 0; round < 6 && me.list.length < SCAN_N; round++) for (const q of scanSet(games, 14)) {
      if (S !== me || me.list.length >= SCAN_N) break;
      if (seen.has(q.fen)) continue; seen.add(q.fen);
      if (!q.squares.length && me.list.filter(x => !x.squares.length).length >= 2) continue;
      if (await verified(q, ask) && S === me) { me.list.push(q); if (page === "scan" && me.i === me.list.length - 1) { me.t0 = Date.now(); render(); } }
    }
  })().catch(() => { me.err = "引擎沒有回應，回首頁再試一次。"; }).finally(() => { me.filling = false; if (S === me && page === "scan" && me.i >= me.list.length) render(); });
}
function startScan() { if (!games.length) return; newScan(); go("scan"); }
function scanPage() {
  if (!S) { if (!games.length) return today(); newScan(); }
  if (S.i >= S.list.length && (S.filling || !S.list.length)) return `<div class="page"><div class="card hero"><h1>${S.filling ? "正在準備題目" : "這次沒有題目"}</h1><p>${S.filling ? "每題都會先用引擎確認答案，要幾秒鐘。" : S.err || "多下幾盤棋再來。"}</p><a class="btn" href="#today">回今天的訓練</a></div></div>`;
  if (S.i >= S.list.length) return `<div class="page"><div class="card hero"><h1>${S.list.length} 題裡，${S.right} 題全對</h1><p>平均每題 ${(S.ms / S.list.length / 1000).toFixed(0)} 秒。先求全對，再求快。</p>${scanTrend()}<div class="row"><a class="btn primary" href="#today">回今天的訓練</a><button data-act="scan">再掃 10 題</button></div></div></div>`;
  return boardPage;
}
const boardPage = `<div class="split"><div class="stage"><div id="board"></div></div><div class="card side" id="panel"></div></div>`;
function drawScan() {
  const q = S.list[S.i]; if (!q || !$("#board")) return;
  if (!board) board = new Board($("#board"), { orient: q.me }); board.orient = q.me;
  const tint = {}; for (const s of S.picks) tint[s] = !S.shown ? "pick" : q.squares.includes(s) ? "hit" : "wrong";
  if (S.shown) for (const s of q.squares) tint[s] ||= "missed";
  const own = q.mode === "mine";
  board.set(q.fen, { marks: S.shown ? [] : squares(q.last), tint, right: S.shown && S.ok, arrows: S.shown ? q.squares.map(s => [q.from[s] + s, own ? RED : GREEN]) : [],
    pick: S.shown ? null : s => { const p = new Chess(q.fen).get(s); if (!p || p.type === "k" || (p.color === q.me) !== own) return; S.picks = S.picks.includes(s) ? S.picks.filter(x => x !== s) : [...S.picks, s]; drawScan(); } });
  const ok = S.ok, miss = q.squares.filter(s => !S.picks.includes(s)), extra = S.picks.filter(s => !q.squares.includes(s));
  $("#panel").innerHTML = `<div class="head"><h2>${tile("b")}威脅掃描</h2><span class="mute">${S.i + 1} / ${S.filling ? SCAN_N : S.list.length}</span></div><div class="track"><div style="width:${S.i / (S.filling ? SCAN_N : S.list.length) * 100}%"></div></div>
    <div class="info"><div class="turn"><i class="${q.me}"></i>${own ? "你哪些子有危險？" : "你現在能賺到哪些子？"}</div>
    ${S.shown ? "" : `<p>${own ? "點出所有「對手吃了會賺」的你的子，兵也算。" : "點出所有「你吃了會賺」的對手的子，兵也算。"}有保護、換掉不虧的不用點。</p>`}
    ${S.shown ? `<div class="verdict ${ok ? "ok" : "no"}">${ok ? "全對" : [miss.length && `漏了 ${miss.join("、")}`, extra.length && `${extra.join("、")} ${own ? "其實沒事，吃了不會賺" : "吃了不會賺"}`].filter(Boolean).join("；")}</div><p class="mute">${q.squares.length ? "箭頭是可以吃它的子。" : own ? "這個局面沒有。確認沒有危險，也是該養成的習慣。" : "這個局面沒有便宜可撿，照原本的計畫走就好。"}</p>` : ""}</div>
    <div class="strip note">${S.shown ? `目前全對 ${S.right} / ${S.i + 1} 題` : `已選 ${S.picks.length} 顆`}</div>
    <div class="row bar-main">${S.shown ? `<button class="primary" data-act="scan-next">下一題</button>` : `<button class="primary" data-act="scan-check">${S.picks.length ? "選好了" : "都沒有"}</button>`}</div>`;
  syncBar();
}
function checkScan() {
  const q = S.list[S.i]; S.ok = q.squares.length === S.picks.length && q.squares.every(s => S.picks.includes(s));
  S.ms += Math.min(120e3, Date.now() - S.t0); S.right += S.ok; S.shown = true; beep(S.ok ? "ok" : "no", 0); drawScan();
}
function nextScan() {
  S.i++; S.picks = []; S.shown = false; S.t0 = Date.now();
  if (S.i >= S.list.length && S.filling) return render();
  if (S.i >= S.list.length) { markDay("scan"); train(SAFETY, TRAIN_N); const h = local.get("cwa3:scan", []); h.push([day(), S.right, S.list.length, Math.round(S.ms / S.list.length / 1000), Date.now()]); local.set("cwa3:scan", h.slice(-60)); render(); } else drawScan();
}
function scanTrend() {
  const h = local.get("cwa3:scan", []).slice(-7); if (h.length < 2) return "";
  return `<p class="mute" style="margin:16px 0 4px">威脅掃描最近 ${h.length} 次的全對率</p><div class="bars">${h.map(([d, r, n, s]) => `<span class="mute">${d.slice(5)}</span><div><div class="bar" style="width:${r / n * 100}%"></div></div><span class="num">${pct(r / n)}，${s} 秒</span>`).join("")}</div>`;
}

/* ---------- 開局老毛病 ---------- */
async function startLeaks(btn) {
  btn.disabled = true; btn.textContent = "準備題目…";
  const list = [];
  try {
    for (const o of openingLeaks(games)) {
      const top = await ask(o.fen, opts.depth + 3), after = replay(o.fen, [o.u])[0].after, res = await ask(after, opts.depth + 3);
      if (!top.pv.length || top.pv[0] === o.u || winp(top) - (1 - winp(res)) < .05) continue;
      const pv = replay(o.fen, top.pv.slice(0, 9)), p = { ext: "open", fen: o.fen, last: o.last, pv: pv.map(uci), line: drillLine(pv, top.mate > 0).slice(0, 1), best: uci(pv[0]), bestSan: pv[0].san, played: o.u, playedSan: o.san,
        ref: replay(after, res.pv.slice(0, 8)).map(uci), wb: winp(top), wa: 1 - winp(res), drop: .3, cats: ["open"], why: `你走過 ${o.n} 次。`, move: o.move, g: { id: o.g.id, opp: o.g.opp, date: o.g.date } };
      list.push(p);
    }
  } catch { btn.disabled = false; btn.textContent = "引擎沒有回應，再試一次"; return; }
  if (!list.length) { btn.textContent = "重算後沒有明顯問題"; return; }
  const x = extras(); for (const p of list) x[p.fen] = p; local.set(xkey(), x);
  filter = ""; setName = "開局老毛病"; queue = list; total = list.length; drill = null; go("drill");
}

/* ---------- 練習 ---------- */
/** 開局名稱一律用中文，前面可以帶「白｜」 */
const opName = k => { const [a, b] = k.includes("｜") ? k.split("｜") : ["", k], z = b === "未知開局" ? "" : opening(b).zh; return (a && a + "｜") + (z || b); };
const scopeName = f => { const k = f.slice(f.indexOf(":") + 1); return f.startsWith("game:") ? "這一盤的失誤" : f.startsWith("op:") ? opName(k) : CAT[k]?.[0] || k; };
function filterBox() {
  const p = puzzles(), o = (v, t) => `<option value="${esc(v)}"${v === filter ? " selected" : ""}>${esc(t)}</option>`;
  const by = (f, label, key) => { const c = new Map(); for (const m of p) for (const k of [f(m)].flat()) if (k) c.set(k, (c.get(k) || 0) + 1); return `<optgroup label="${label}">${[...c].sort((a, b) => b[1] - a[1]).slice(0, key === "cat" ? 30 : 14).map(([k, n]) => o(`${key}:${k}`, `${key === "op" ? opName(k) : CAT[k]?.[0] || k}（${n}）`)).join("")}</optgroup>`; };
  const list = `${by(m => m.cats[0], "失誤類型", "cat")}${by(m => m.phase, "階段", "phase")}${by(m => m.g?.opening && m.g.color + "｜" + m.g.opening, "開局", "op")}${by(m => m.clock, "剩餘時間", "clock")}${by(m => m.spent, "思考時間", "spent")}`;  // 少見的類型沒列在選單裡時，補上目前這一個
  return `<label class="scope"><span>練習範圍</span><select data-change="filter">${o("", "今日安排")}${filter && !list.includes(" selected") ? o(filter, scopeName(filter)) : ""}${list}</select></label>`;
}
function newDrill() {
  const p = queue?.[0];
  return p ? { p, fen: p.fen, step: 0, phase: "ask", hint: 0, graded: !!p.retry, seen: false, failed: false, tries: [], view: null, t0: Date.now() } : null;
}
function drillPage() {
  if (!games.length) return `<div class="page"><div class="card hero"><h1>還沒有題目</h1><p>先分析你的對局，失誤會自動變成練習題。</p><a class="btn primary" href="#today">去分析對局</a></div></div>`;
  if (!queue) { queue = plan(); total = queue.length; }
  drill ||= newDrill();
  if (!drill) {
    if (setName === "弱點特訓") markDay("fresh");
    const s = progress(), left = setName ? 0 : puzzles().filter(m => match(m) && !s.cards[m.fen]).length;
    return `<div class="page"><div class="card hero"><h1>${setName ? setName + "完成" : filter ? "這個範圍練完了" : "失誤複習完成"}</h1><p>${left ? `還有 ${left} 題新的。` : "答得又快又對的題目會隔比較久，常錯的會更早再考。"}</p>
      <div class="row">${left ? `<button class="primary" data-act="again">再練 10 題</button>` : ""}${filter.startsWith("game:") && !setName ? `<button data-act="open" data-id="${esc(filter.slice(5))}">回這盤棋</button>` : ""}<a class="btn ${left ? "" : "primary"}" href="#today">回今天的訓練</a></div>${setName ? "" : filterBox()}</div></div>`;
  }
  return boardPage;
}
function drawDrill(from) {
  const d = drill, p = d.p, you = p.fen.split(" ")[1];
  if (!$("#board")) return;
  if (!board) board = new Board($("#board"), { orient: you, onMove: (m, dropped) => tryMove(m, dropped) });
  board.orient = you;
  if (d.phase === "ask") {
    const next = p.line[d.step];
    board.set(d.fen, { movable: true, marks: squares(d.last || p.last), ring: d.hint === 1 ? next.slice(0, 2) : null, arrows: d.hint > 1 ? [[next, GREEN]] : [], from });
  } else if (d.phase === "wrong") board.set(d.after, { marks: squares(d.bad), arrows: d.punish[0] ? [[d.punish[0], RED]] : [], from });
  else if (d.phase === "done") showLine(false);
  else {
    board.set(d.after || d.fen, { marks: squares(d.bad || d.last), from });
    const b = $("#panel .bar-main"); if (b) { b.inert = true; setTimeout(() => { if (drill === d && d.phase === "judging" && page === "drill") panel(); }, 350); return; }
  }
  panel();
}
function panel() {
  const d = drill, p = d.p, white = p.fen.split(" ")[1] === "w", el = $("#panel");
  if (!el) return;
  const reply = d.phase === "wrong" && d.punish[0] ? replay(d.after, [d.punish[0]])[0]?.san : "";
  const [left, again] = leftOf(queue);
  const top = `<div class="head"><h2>${tile(setName ? "n" : "p")}${esc(setName || (filter ? scopeName(filter) : "複習失誤"))}</h2><span class="mute">${left || !again ? `剩 ${left} 題` : ""}${again ? `${left ? "，" : ""}重考 ${again} 題` : ""}</span></div><div class="track"><div style="width:${total ? Math.max(0, 1 - left / total) * 100 : 0}%"></div></div>`;
  const from = p.ext === "lichess" ? `<p class="mute">${setName && total - queue.length < 1 ? `${local.get("cwa3:fresh", {}).old ? `這 ${total} 題` : `這 ${total} 題你沒看過，`}專練你最近最常錯的「${esc(local.get("cwa3:fresh", {}).topic || CAT[p.cats[0]][0])}」。` : ""}難度 ${p.rating}，題目來自 lichess。</p>` : `<p class="mute">${p.ext ? "你常走到這個局面。最近一次" : ""}對 ${esc(p.g.opp)}，${esc(p.g.date)}，第 ${p.move} 手${p.spentSec != null ? `。當時想了 ${p.spentSec} 秒` : ""}。</p>`;
  let body = "", bar = "", strip = "";
  if (d.phase === "ask") {
    body = `<div class="turn"><i class="${white ? "w" : "b"}"></i>${d.step ? "對，繼續" : `輪到你走（${white ? "白" : "黑"}）`}</div>
      <p id="say">${d.hint > 1 ? "照箭頭走一次。看了箭頭，這題熟練度只會加一點點。" : d.hint ? "要動的是綠框這顆子。" : d.step ? "對手回應了，下一步呢？" : p.wb === 1 ? "這裡有強制的將死，找出來。" : new Chess(p.fen).inCheck() ? "你被將軍了，找出最好的應法。" : p.wb >= .75 ? "你佔優勢，找出保持優勢的一步。" : p.wb <= .4 ? "局面吃緊，找出最頑強的一步。" : "找出最好的一步。"}</p>${from}`;
    bar = `<button data-act="hint"${d.hint > 1 ? " disabled" : ""}>${d.hint ? "再提示" : "提示"}</button><button data-act="give">看答案</button>`;
    if (!d.step && !setName) strip = filterBox();
  } else if (d.phase === "judging") { body = `<div class="turn"><i class="${white ? "w" : "b"}"></i>引擎判斷中…</div><p>看看這步夠不夠好。</p>${from}`; bar = `<button disabled>提示</button><button disabled>看答案</button>`; }
  else if (d.phase === "wrong") {
    body = `<div class="verdict no">${esc(d.badSan)} ${d.still ? "還是大優，但有更好的" : "不夠好"}</div><p>${d.bad === p.played && d.step === 0 ? "這就是你當時走的。" : ""}${reply ? `紅色箭頭是對手的回應 ${esc(reply)}。` : ""}先想想為什麼，再試一次。</p>`;
    bar = `<button data-act="give">看答案</button><button class="primary" data-act="retry">再試一次</button>`;
  } else {
    const card = progress().cards[p.fen], v = d.view, sans = replay(p.fen, v.lines[v.tab].moves).map(m => m.san);
    // 勝率列同時是切換鈕：點哪一列，棋盤和下面的走法就換成那一種
    const win = [p.played ? p.wb : null, p.played ? p.wa : null], san = [p.bestSan, p.playedSan];
    const lines = v.lines.length < 2 ? "" : `<div class="lines">${v.lines.map((l, i) => { const k = l.name === "正解" ? 0 : l.name === "你剛才走的" ? 2 : 1, w = win[k];
      return `<button data-act="tab" data-i="${i}" class="l${k}${i === v.tab ? " on" : ""}" aria-pressed="${i === v.tab}"><span>${["正解", p.ext ? "常走" : "當時", "剛才"][k]} <b>${esc(k === 2 ? d.goodSan : san[k])}</b></span>${w == null ? `<em>也很好</em>` : `<i class="meter"><i style="width:${steep(w) * 100}%"></i></i><span class="num">${odds(w)}</span>`}</button>`; }).join("")}</div>`;
    const again = d.again ? "等一下再考" : card?.due ? `${dueText(card.due)}再考` : "";
    body = `<div class="verdict ${d.gave ? "" : "ok"}">${d.gave ? `正解是 ${esc(p.bestSan)}` : d.mine ? "這一步也很好" : d.failed ? "這次找到了" : "就是這一步"}${again ? `<small>${again}</small>` : ""}</div>
      <p class="say">${v.walk && v.i ? stepText(replay(p.fen, v.lines[v.tab].moves), v.i - 1, v.lines[v.tab].name === "正解" || v.i > 1) : drillText(d)}</p>
      ${lines}
      <div class="extra"><p class="mute">下次記得：${CAT[p.cats[0]][1]}</p>
      <p class="kinds"><span>類型</span>${p.cats.map(c => CAT[c][0]).join("、")}</p>
      <div class="row more">${PLAY}${p.g && p.ply != null ? `<button data-act="open" data-id="${esc(p.g.id)}" data-ply="${p.ply + 1}">${ICON.game}看整盤</button>` : ""}<button data-act="off">${ICON.off}別再考這題</button></div></div>`;
    strip = `<div class="line" role="group" aria-label="後續走法，點一步看棋盤">${sans.map((s, i) => `<button data-act="ply" data-i="${i + 1}" class="${v.i === i + 1 ? "on" : ""}"${v.i === i + 1 ? ` aria-current="step"` : ""}>${esc(s)}</button>`).join("")}</div>`;
    bar = `${stepBtn("prev", v.i > 0)}${stepBtn("next", v.i < sans.length)}${MORE}<button class="primary" data-act="nextq">下一題</button>`;
  }
  keepScroll(el, () => { el.innerHTML = `${top}<div class="info" data-k="${d.phase}">${body}</div><div class="strip">${strip}</div><div class="row bar-main">${bar}</div>`; });
  syncBar(); fitTips(); tell(($("#panel .verdict") || $("#panel .turn"))?.innerText || "");
}
/** 手機：說明下面還有空位，就放「下次記得」和類型；放不下就留在「⋯」裡，不讓說明變成要捲 */
function fitTips() {
  const box = $("#panel .info"), x = box?.querySelector(".extra"); if (!x || !document.body.classList.contains("focus")) return;
  for (const c of ["tips", "tip"]) { x.className = "extra " + c; if (box.scrollHeight <= box.clientHeight + 1) return; } x.className = "extra";
}
/** 答完的說明：先講正解好在哪，再講當時那步錯在哪 */
function drillText(d) {
  const p = d.p, pv = replay(p.fen, p.pv), g = p.g && games.find(x => x.id === p.g.id), prev = g && p.ply ? replay(g.start, g.uci.slice(0, p.ply)).at(-1) : null, all = prev ? [prev, ...pv] : pv, end = pv.findIndex(m => m.san.endsWith("#"));
  if (d.mine && d.view.lines[d.view.tab].name === "你剛才走的") { const mv = replay(p.fen, d.mine.moves); return linkTerms(`<b>${esc(d.goodSan)}</b>：${plain(describe(mv, d.mine.i - 1, "ok"))}<br>想看正解，點下面的「正解」。`); }
  const also = d.goodSan && d.goodSan !== d.wantSan ? `${esc(d.goodSan)} 也很好，${d.off ? "這一步的" : ""}正解是 ${esc(d.wantSan)}。<br>` : "";
  const mate = p.wb === 1 && end >= p.line.length ? `接下來照正解走，第 ${(end >> 1) + 1} 步 ${esc(pv[end].san.replace("#", ""))} 將死。` : "";
  const right = pv.length ? `${d.gave ? "" : `<b>${esc(pv[0].san)}</b>：`}${plain(describe(all, all.length - pv.length, true))}${mate}` : "";
  // 漏吃的題目，正解那句已經說完了，不再重複一次
  const why = p.played && p.why && !/^較好的走法是/.test(p.why) && p.cats[0] !== "m:hang" ? `<br>${p.ext === "open" ? "" : `你當時走 <b>${esc(p.playedSan)}</b>：`}${plain(p.why)}` : "";
  return linkTerms(also + right + why);
}
const ICON = Object.fromEntries(Object.entries({ play: '<path d="M7 5l12 7-12 7z"/>', game: '<path d="M4 18l5-7 4 4 7-9"/><path d="M4 21h16"/>', off: '<circle cx="12" cy="12" r="8"/><path d="M6.5 6.5l11 11"/>', drill: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>' }).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`]));
const PLAY = `<button data-act="playout" title="從這個局面開始跟引擎下">${ICON.play}<span><span class="long">從這裡</span>跟引擎下</span></button>`;
const MORE = `<button class="arrow dots" data-act="more" aria-label="更多"><svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg></button>`;
const stepBtn = (k, on) => `<button class="arrow" data-act="${k}" aria-label="${k === "prev" ? "上一步" : "下一步"}"${on ? "" : " disabled"}><svg viewBox="0 0 24 24"><path d="${k === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}"/></svg></button>`;
/** 重畫面板時保留說明和走法列的捲動位置，並把目前這一步捲進畫面 */
function keepScroll(el, paint) {
  const old = el.querySelector(".info"), k = old?.dataset.k, y = old?.scrollTop || 0, x = el.querySelector(".line")?.scrollLeft || 0;
  paint();
  const info = el.querySelector(".info"), line = el.querySelector(".line"), on = line?.querySelector(".on, [aria-current]");
  if (info && info.dataset.k === k) info.scrollTop = y;
  if (line) { line.scrollLeft = x; if (on) middle(line, on, !spin); }
}
const dueText = due => { const n = Math.round((new Date(due) - new Date(day())) / 864e5); return n <= 0 ? "今天" : n === 1 ? "明天" : `${n} 天後`; };

function grade(ok) {
  const d = drill, p = d.p;
  if (d.graded) return;
  d.graded = true; train(p.cats);
  const s = progress(), secs = (Date.now() - d.t0) / 1000;
  if (p.ext === "lichess" && setName) ratePuzzle(p.rating, !ok ? 0 : d.seen ? .5 : 1);
  if (p.ext && !ok) { const x = extras(); x[p.fen] = { ...p, retry: undefined, again: undefined }; local.set(xkey(), x); }
  if (p.ext === "lichess" && ok && !extras()[p.fen]) return;
  if (ok && s.cards[p.fen]?.due > day()) return;  // 還沒到期就練，答對不延長間隔
  if (!s.cards[p.fen] || s.cards[p.fen].due <= day()) s.log = { [day()]: (s.log[day()] || 0) + 1 };
  const c = schedule(s.cards[p.fen], !ok ? "again" : d.seen || secs > 60 ? "hard" : secs < 10 * p.line.length && !d.seen && !d.helped ? "easy" : "good");
  c.due = day(Math.max(1, c.iv)); c.u = Date.now();
  s.cards[p.fen] = c; local.set(pkey(), s);
}
async function tryMove(m, dropped) {
  const d = drill, p = d.p, u = uci(m), want = p.line[d.step], from = dropped ? undefined : u;
  if (d.phase !== "ask") return;
  moveFeel(m);
  if (u === want && d.step + 2 < p.line.length) {
    const r = replay(m.after, [p.line[d.step + 1]])[0];
    d.phase = "judging"; d.after = m.after; d.bad = u;
    board.set(m.after, { marks: squares(u), from });
    await new Promise(k => setTimeout(k, 420));
    if (drill !== d) return;
    d.step += 2; d.fen = r.after; d.last = uci(r); d.bad = d.after = null; d.phase = "ask"; d.hint = 0;
    moveFeel(r); return drawDrill(d.last);
  }
  let good = u === want || new Chess(m.after).isCheckmate(), punish = [], still = false;
  if (!good) {
    d.phase = "judging"; d.after = m.after; d.bad = u; drawDrill(from);
    try {
      if (u === p.played && !d.step) punish = p.ref;
      else {
        const top = await ask(d.fen, opts.depth), res = await ask(m.after, opts.depth);
        good = isGood(top, res); punish = res.pv;
        // 差一點點才沒過關的，算深一點再決定，免得好棋被當成錯棋
        if (!good && !(top.mate > 0) && winp(top) - (1 - winp(res)) < .12) { const a = await ask(d.fen, opts.depth + 5), b = await ask(m.after, opts.depth + 5); good = isGood(a, b); punish = b.pv; }
        still = !good && !(top.mate > 0) && 1 - winp(res) >= .8;
      }
    } catch (err) {
      if (drill !== d) return;
      d.phase = "ask"; d.bad = d.after = null; drawDrill();
      $("#say").textContent = "引擎沒有回應，請再走一次。"; return;
    }
    if (drill !== d) return;
  }
  if (good) { d.goodSan = m.san; d.wantSan = replay(d.fen, [want])[0]?.san; d.mine = u === want ? null : { moves: [...d.p.line.slice(0, d.step), u, ...punish], i: d.step + 1 }; d.off = d.step && u !== want; return finish(true); }
  beep("no"); grade(false);
  Object.assign(d, { phase: "wrong", still, failed: true, bad: u, badSan: m.san, punish, after: m.after });
  drawDrill();
}
function finish(found) {
  const d = drill, p = d.p;
  if (!found) d.gave = true;
  grade(found && !d.failed);
  if (found && !d.failed) beep("ok");
  queue.shift(); doneFresh(p);
  d.again = (d.failed || d.gave) && (p.again || 0) < 2;  // 同一輪最多再考兩次，之後留給明天
  if (d.again) queue.push({ ...p, retry: true, again: (p.again || 0) + 1 });
  const lines = [{ name: "正解", moves: p.pv }, ...(p.played ? [{ name: p.ext ? "你常走的" : "你當時走的", moves: [p.played, ...p.ref] }] : [])];
  if (d.mine) lines.push({ name: "你剛才走的", moves: d.mine.moves });
  d.phase = "done"; d.view = d.mine ? { lines, tab: lines.length - 1, i: d.mine.i } : { lines, tab: 0, i: found ? p.line.length : 0 };  // 走了另一步好棋就停在那一步，想看正解再自己點
  drawDrill();
}
function showLine(animate = true) {
  const d = drill, v = d.view, moves = replay(d.p.fen, v.lines[v.tab].moves), m = moves[v.i - 1], nx = moves[v.i];
  if (animate) moveSound(m);
  board.set(m ? m.after : d.p.fen, { right: v.i > 0 && !d.gave && !(d.p.played && v.tab === 1), marks: m ? [m.from, m.to] : squares(d.p.last), arrows: nx && !(v.lines[v.tab].name === "你剛才走的" && !v.walk) ? [[uci(nx), v.tab === 1 && d.p.played && v.i <= 1 ? RED : GREEN]] : [], from: animate && m ? uci(m) : undefined });
}
const stepLine = (i, tab) => { const v = drill.view; if (tab != null) { v.tab = tab; i = 0; } v.walk = true; v.i = Math.max(0, Math.min(replay(drill.p.fen, v.lines[v.tab].moves).length, i)); showLine(); panel(); };
const nextQ = () => { drill = null; render(); };

/* ---------- 弱點報告 ---------- */
let scope = { n: 30, tc: "", src: "" };
const TC = { rapid: "快棋", blitz: "超快棋", bullet: "子彈", daily: "通訊", classical: "慢棋" };
const rateRows = (list, keys, f, base) => {
  const rows = keys.map(k => { const n = list.reduce((s, g) => s + (g.stats[base][k] || 0), 0), bad = list.reduce((s, g) => s + g.mistakes.filter(m => f(m) === k).length, 0); return [k, n, bad, n ? bad / n * 100 : 0]; }).filter(r => r[1] >= 10);
  const max = Math.max(...rows.map(r => r[3]), .01);
  return rows.length ? `<div class="bars">${rows.map(([k, , bad, r]) => `<button data-act="filter" data-f="${base}:${k}"${bad ? "" : " disabled"}>${k}</button><div><div class="bar" style="width:${r / max * 100}%"></div></div><span class="num">${r.toFixed(1)}</span>`).join("")}</div>` : "";
};
const winRate = v => pct((v.filter(g => g.result === "勝").length + v.filter(g => g.result === "和").length / 2) / v.length);
const per100 = v => v.reduce((s, g) => s + g.mistakes.length, 0) / Math.max(1, v.reduce((s, g) => s + g.moves, 0)) * 100;
const byKey = (v, f) => { const o = new Map(); for (const g of v) { const k = f(g); (o.get(k) || o.set(k, []).get(k)).push(g); } return [...o]; };

/** 練過的類型，實戰有沒有變少。固定看全部對局，不受上面的範圍影響 */
function effectCard() {
  const order = { worse: 0, better: 1, same: 2, wait: 3 }, list = [...effects()].sort((a, b) => order[a[1].state] - order[b[1].state] || b[1].b.n - a[1].b.n);
  const label = e => ({ better: "變少了", worse: "變多了", same: "還看不出差別", wait: e.need ? `再下 ${e.need} 盤` : "之前的對局太少" })[e.state];
  const tip = c => SAFETY.includes(c) ? "換個練法：多做威脅掃描，下棋時每一步都先掃一遍。" : "換個練法：做弱點特訓，別只複習舊題。";
  const rate = s => s.rate.toFixed(1);
  return `<div class="card"><h2>練習有沒有用</h2>${list.length ? `<p class="mute">比較開始練之前和之後，實戰每 100 步犯幾次。</p>${list.map(([c, e]) => `<div class="eff ${e.state}"><b>${CAT[c][0]}</b><span class="${e.state === "better" ? "ok" : e.state === "worse" ? "no" : "mute"}">${label(e)}</span><p class="mute">${e.state === "wait" ? (e.need ? `開始練之後下了 ${e.a.games} 盤，滿 20 盤才比較。` : "開始練之前至少要有 10 盤，才有得比。") : `之前 ${rate(e.b)} 次（${e.b.games} 盤），之後 ${rate(e.a)} 次（${e.a.games} 盤）。${e.state === "worse" ? tip(c) : ""}`}</p></div>`).join("")}` : `<p style="margin:0">同一類練滿 ${TRAIN_N} 題後，這裡會比較練習前後，你在實戰中少犯了多少。</p>`}</div>`;
}

function eloCard(list) {
  // 兩個網站、不同時制的分數不能混在一起，取盤數最多的那組
  const v = (byKey(list.filter(g => g.elo), g => (SITE[g.src || "chess"] || "PGN") + "|" + g.tclass).sort((a, b) => b[1].length - a[1].length)[0]?.[1] || []).slice().reverse();
  if (v.length < 5) return "";
  const e = v.map(g => g.elo), lo = Math.min(...e), hi = Math.max(...e), y = x => 46 - (x - lo) / Math.max(1, hi - lo) * 42, d = e.at(-1) - e[0];
  return `<div class="card"><h2>${SITE[v[0].src || "chess"] || ""} ${TC[v[0].tclass] || ""}等級分 ${e.at(-1)}，這段期間${d ? (d > 0 ? "上升 " : "下降 ") + Math.abs(d) : "持平"}</h2><svg class="elo" viewBox="0 0 100 50" preserveAspectRatio="none" role="img" aria-label="等級分從 ${e[0]} 到 ${e.at(-1)}，最高 ${hi}，最低 ${lo}"><polyline points="${e.map((x, i) => `${i / (e.length - 1) * 100},${y(x).toFixed(1)}`).join(" ")}" fill="none" stroke="#f5b946" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg><p class="mute" style="margin:8px 0 0">${esc(v[0].date)} 到 ${esc(v.at(-1).date)}，最低 ${lo}，最高 ${hi}。</p></div>`;
}
function report() {
  if (!games.length) return `<div class="page"><div class="card hero"><h1>還沒有資料</h1><p>分析對局後，這裡會告訴你輸在哪。</p><a class="btn primary" href="#today">去分析對局</a></div></div>`;
  let list = games.filter(g => (!scope.tc || g.tclass === scope.tc) && (!scope.src || (g.src || "chess") === scope.src)); if (scope.n) list = list.slice(0, scope.n);
  const all = list.flatMap(g => g.mistakes), cats = topCats(all), top = cats.filter(c => c[0] !== "other").slice(0, 3), max = cats[0]?.[1] || 1;
  const tcs = [...new Set(games.map(g => g.tclass).filter(Boolean))], srcs = [...new Set(games.map(g => g.src || "chess"))];
  const sel = (v, cur, t) => `<option value="${v}"${v == cur ? " selected" : ""}>${t}</option>`;
  const half = Math.floor(list.length / 2), now = list.slice(0, half), old = list.slice(half);
  const diff = half >= 10 ? per100(now) - per100(old) : null;
  // 差距要大於隨機波動才說變好或變差
  const err = v => v.reduce((s, g) => s + g.mistakes.length, 0) / Math.max(1, v.reduce((s, g) => s + g.moves, 0)) ** 2 * 1e4;
  const noise = 2 * Math.sqrt(err(now) + err(old));
  const had = list.filter(g => g.hadWin), blown = had.filter(g => g.result !== "勝"), late = blown.some(g => !g.mistakes.some(m => m.wb >= .75));
  // 標題說的是「輸在哪」，所以優先只看輸掉的對局；輸的太少才看全部
  const lostG = list.filter(g => g.result === "負"), lostM = lostG.flatMap(g => g.mistakes), few = lostM.length < 10, pool = few ? all : lostM, safeN = pool.filter(m => SAFETY.includes(m.cats[0])).length, safety = pool.length >= (few ? 20 : 10) ? safeN / pool.length : 0;
  const rate = k => { const n = list.reduce((s, g) => s + (g.stats.spent[k] || 0), 0); return n >= 30 ? all.filter(m => m.spent === k).length / n : null; };
  const quick = rate(SPENT[0]), slow = rate(SPENT[2]), leaks = openingLeaks(list);
  const pace = quick == null || slow == null ? "" : quick > slow * 1.3 ? "想得少的時候錯得多，代表你常走太快。放手前多看一眼。" : slow > quick * 1.3 ? "想得久的時候錯得更多，代表你不是走太快，而是局面一複雜就看漏。威脅掃描最對症。" : "想多久和失誤率關係不大。";
  const row = ([k, v], act) => `<tr><td>${act ? `<a href="#drill" data-act="filter" data-f="op:${esc(k)}">${esc(opName(k))}</a>` : esc(k)}</td><td>${v.length}</td><td>${winRate(v)}</td><td>${per100(v).toFixed(1)}</td></tr>`;
  const card = (h, b, n = "") => b ? `<div class="card"><h2>${h}</h2>${b}${n && `<p class="mute" style="margin:10px 0 0">${n}</p>`}</div>` : "";
  const clock = rateRows(list, CLOCKS, m => m.clock, "clock"), spent = rateRows(list, SPENT, m => m.spent, "spent");
  return `<div class="page"><h1>${safety >= .5 ? few ? "先顧好子的安全" : "你多半輸在送子和漏吃" : "你的弱點"}</h1>${safety >= .35 ? `<p class="sub">${few ? `${list.length} 盤` : `你輸掉的 ${lostG.length} 盤`}裡，${pool.length} 個失誤有 ${safeN} 個是送子、沒顧到被攻擊的子或漏吃。先改這件事最有效。</p><button class="primary" data-act="scan">做威脅掃描</button>` : ""}
    <div class="fields"><label>範圍<select data-change="scope-n">${sel(0, scope.n < games.length ? scope.n : 0, `全部 ${games.length} 盤`)}${[10, 30, 50, 100].filter(n => n < games.length).map(n => sel(n, scope.n, `最近 ${n} 盤`)).join("")}</select></label>
    ${srcs.length > 1 ? `<label>來源<select data-change="scope-src">${sel("", scope.src, "全部")}${srcs.map(t => sel(t, scope.src, SITE[t] || "PGN")).join("")}</select></label>` : ""}
    ${tcs.length > 1 ? `<label>時制<select data-change="scope-tc">${sel("", scope.tc, "全部")}${tcs.map(t => sel(t, scope.tc, TC[t] || t)).join("")}</select></label>` : ""}</div>
    ${list.length < 20 ? `<p class="mute">目前只有 ${list.length} 盤，結論先當參考，20 盤以上比較可靠。</p>` : ""}
    ${card(top.length > 1 ? `先改這${["", "", "兩", "三"][top.length]}個` : "先改這個", top.map(([k, n]) => `<div class="weak"><div><b>${CAT[k][0]}</b><div class="count"><div><div class="bar" style="width:${n / max * 100}%"></div></div><span class="num">${n} 次</span></div><p class="mute">${CAT[k][1]}</p></div><button data-act="filter" data-f="cat:${k}">練習</button></div>`).join("") || "<p>這個範圍沒有找到明顯的失誤。</p>")}
    ${effectCard()}
    ${diff == null ? "" : card(Math.abs(diff) < noise ? "失誤率沒有明顯變化" : diff < 0 ? "失誤變少了" : "最近失誤變多了", `<p style="margin:0">較近的 ${now.length} 盤，每 100 步 <b>${per100(now).toFixed(1)}</b> 個失誤；更早的 ${old.length} 盤是 <b>${per100(old).toFixed(1)}</b> 個。</p>`)}
    ${eloCard(list)}
    ${card("每 100 步的失誤：各階段", rateRows(list, PHASES, m => m.phase, "phase"), "數字越高，那個階段越弱。點名稱可以直接練。")}
    ${card("每 100 步的失誤：想了多久", spent, pace)}
    ${card("每 100 步的失誤：剩餘時間", clock)}
    ${card("所有失誤類型", cats.length ? `<div class="bars">${cats.map(([k, n]) => `<button data-act="filter" data-f="cat:${k}">${CAT[k][0]}</button><div><div class="bar" style="width:${n / max * 100}%"></div></div><span class="num">${n}</span>`).join("")}</div>` : "", "只算虧很多的失誤，並用更深的分析重算過。類型由規則判斷，偶爾會分錯。")}
    ${card("領先卻沒贏", had.length ? `<p>曾經大優的 ${had.length} 盤裡，${blown.length ? `有 <b>${blown.length}</b> 盤沒贏。` : "每一盤都贏下來了。"}${late ? `下面列出有明顯失手的，其他是慢慢流失的。` : ""}</p>${blown.map(g => [g, g.mistakes.filter(m => m.wb >= .75).sort((a, b) => b.drop - a.drop)[0]]).filter(x => x[1]).slice(0, 6).map(([g, m]) => `<div class="weak"><div><b>對 ${esc(g.opp)}</b><p class="mute">${esc(g.date)}，第 ${m.move} 手<br>勝率 ${odds(m.wb)} 掉到 ${odds(m.wa)}</p></div><button data-act="convert" data-id="${esc(g.id)}" data-ply="${m.ply}">${wonBack()[m.fen] ? "✓ 再贏一次" : "把它贏下來"}</button></div>`).join("")}` : "", blown.length ? "從失手前一刻開始，跟引擎下到贏為止。" : "")}
    ${card("開局老毛病", leaks.length ? `<table><tr><th>局面</th><th>你常走</th><th>次數</th><th>平均掉勝率</th></tr>${leaks.map(o => `<tr><td>第 ${o.move} 手，${o.fen.split(" ")[1] === "w" ? "執白" : "執黑"}</td><td>${esc(o.san)}</td><td>${o.n}</td><td>${pct(o.loss)}</td></tr>`).join("")}</table><div class="row"><button data-act="leaks">練習</button></div>` : "", "同一個局面重複走出虧損的同一步。改掉一個，之後每盤都受益。")}
    ${card("執白和執黑", `<table><tr><th></th><th>盤數</th><th>得分率</th><th>每百步失誤</th></tr>${byKey(list, g => "執" + g.color).map(r => row(r)).join("")}</table>`)}
    ${card("開局", `<table><tr><th></th><th>盤數</th><th>得分率</th><th>每百步失誤</th></tr>${byKey(list, g => g.color + "｜" + g.opening).filter(x => x[1].length > 1).sort((a, b) => b[1].length - a[1].length).slice(0, 8).map(r => row(r, true)).join("")}</table>`, "和棋算半分。盤數少的開局先別下結論。")}</div>`;
}

/* ---------- 對局與覆盤 ---------- */
let G = null;
function gamesPage() {
  if (!G) return games.length ? `<div class="page"><h1>對局</h1><div class="card">${games.map(gameRow).join("")}</div></div>`
    : `<div class="page"><div class="card hero"><h1>還沒有對局</h1><a class="btn primary" href="#today">去分析對局</a></div></div>`;
  return gamePage();
}
const gamePage = () => `<div class="split rev${G.sum ? " sum" : ""}"><div class="stage"><div class="who" id="who-foe"></div><div class="deck"><div class="ebar" role="img"><i></i><b></b></div><div id="board"></div></div><div class="who" id="who-me"></div></div><div class="card side" id="panel"></div></div>`;
/** ply 沒給就先看總結。網址會記住哪一盤、第幾步，重新整理或存成書籤都回得來 */
function makeGame(id, ply) {
  const g = games.find(x => x.id === id); if (!g) return null;
  const moves = replay(g.start, g.uci), sum = ply == null; saw(g);
  return { g, moves, kinds: [], i: sum ? moves.length : Math.max(0, Math.min(moves.length, ply | 0)), line: null, sum, fromSum: sum, timer: 0 };
}
const gameHash = () => `#games/${encodeURIComponent(G.g.id)}${G.sum ? "" : "/" + G.i}`;
let hashTimer = 0; const keepHash = () => { if (hashTimer) return; hashTimer = setTimeout(() => { hashTimer = 0; if (G && page === "games" && location.hash !== gameHash()) history.replaceState(history.state, "", gameHash()); }, 250); };
function openGame(id, ply) {
  const s = makeGame(id, ply); if (!s) return;
  G = s; addClock(s.g); history.pushState({ game: 1, n: depth() + 1 }, "", gameHash()); go("games", true);
}
/** 舊對局沒有計時，打開時去原網站補一次。連不到就下次再試 */
async function addClock(g) {
  if (g.clk) return; const pgn = await fetchPgn(g); if (pgn == null) return;
  Object.assign(g, clocksOf(pgn, g.uci.length)); await saveGame(user, g); if (G?.g === g && page === "games" && !scrub) drawGame({ still: true });
}
const two = n => String(n).padStart(2, "0");
/** 剩餘時間：9:45、1:02:03；不到 10 秒顯示到小數；通訊棋用天 */
const clockText = s => s >= 86400 ? `${Math.floor(s / 86400)} 天 ${Math.floor(s % 86400 / 3600)} 時` : s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s % 3600 / 60))}:${two(Math.floor(s % 60))}` : s < 10 ? `0:0${s.toFixed(1)}` : `${Math.floor(s / 60)}:${two(Math.floor(s % 60))}`;
/** 第 i 步走完時，side 這一方剩幾秒 */
function clockAt(side, i) {
  const { clk, tc } = G.g; if (!clk?.length) return null;
  for (let k = i; k > 0; k--) if (G.moves[k - 1].color === side) return clk[k - 1];
  return tc ? tc[0] : null;
}
/** 第 i 步想了多久 */
function spentAt(i) {
  const { clk, tc } = G.g; if (!clk?.length || !tc) return "";
  const s = Math.max(0, clockAt(G.moves[i - 1].color, i - 1) - clk[i - 1] + tc[1]);
  return `想了 ${s < 10 ? +s.toFixed(1) : s < 60 ? Math.round(s) : `${Math.floor(s / 60)} 分 ${Math.round(s % 60)}`} 秒`;
}
/** 某一步的說明，走法名稱放前面 */
const stepText = (moves, i, best) => `<b>${esc(moves[i].san)}</b>：${linkTerms(plain(describe(moves, i, best)))}`;

/* 每一步的評價：看分析時存好的勝率、引擎首選、次佳走法和開局譜，雙方都算 */
const KIND = {
  brill: ["妙手", "是妙手", "棄掉一顆子，而且這是最好或幾乎最好的走法。"],
  great: ["關鍵好棋", "是關鍵好棋", "只有這步好，換別的走法局面就差一截。"],
  tricky: ["刁鑽", "很刁鑽", "不是最準的走法，但丟給對方一個難題：雙攻、棄子或將死威脅。"],
  book: ["開局譜", "是開局譜上的走法", "有名字的開局走法。很多人走過，但不保證是最好的一步。"],
  best: ["最佳", "是最佳走法", "跟引擎的首選一樣。"],
  good: ["很好", "很好", "跟最佳走法幾乎一樣好。"],
  ok: ["可以", "可以", "還不錯，只虧一點點。"],
  slip: ["不精確", "不夠精確", "有更好的走法，虧大約半個兵。"],
  miss: ["失誤", "是失誤", "虧掉大約一個兵，或讓局面明顯變差。"],
  lost: ["錯過機會", "錯過了機會", "對方走錯或有得賺，但沒有抓到。"],
  blunder: ["嚴重失誤", "是嚴重失誤", "虧很多，常常直接決定輸贏。"],
};
const WEAK = ["slip", "miss", "lost", "blunder"], heavy = k => k === "miss" || k === "lost" || k === "blunder";
const mineAt = i => G.moves[i - 1].color === G.g.me;
/** 第 i 步走完的勝率（你的視角）：背景細算過就用細算的 */
const wpAt = i => G.g.rv?.wp[i] ?? G.g.wp[i];
const lossAt = i => (wpAt(i - 1) - wpAt(i)) * (mineAt(i) ? 1 : -1);
/* 分級用的勝率比顯示的陡一點：Stockfish 的 1 分比一般棋站的 1 分大，照同一盤棋對過 */
const steep = w => w >= 1 ? 1 : w <= 0 ? 0 : 1 / (1 + Math.exp(-.9 * SCORE(w)));
/** 畫面上的勝率跟分級用同一個算法，評價和數字才對得起來 */
const odds = w => { const n = Math.round(steep(w) * 100); return `${w < 1 && n > 99 ? 99 : w > 0 && n < 1 ? 1 : n}%`; };
/** 走棋方這步虧多少，用來分級。已經大優或大劣時勝率不太動，改看分數掉多少 */
function costAt(i) {
  const f = w => mineAt(i) ? w : 1 - w, a = f(wpAt(i - 1)), b = f(wpAt(i)), s = SCORE(a), d = steep(a) - steep(b);
  return Math.abs(s) < 6 ? Math.max(d, Math.min(.16, (s - SCORE(b)) / 25)) : d;
}
const badAt = i => G.g.mistakes.find(z => z.ply === i - 1);
const bmAt = i => G.g.rv?.bm[i - 1] ?? G.g.bm?.[i - 1] ?? "", bestAt = i => bmAt(i) === uci(G.moves[i - 1]);
/** 漏掉將死，或該白吃一顆大子卻沒吃。已經大優時勝率不太動，要另外看 */
function skippedAt(i) {
  const m = G.moves[i - 1], bm = bmAt(i); if (!bm || bestAt(i)) return false;
  const f = w => mineAt(i) ? w : 1 - w, a = f(wpAt(i - 1)), b = f(wpAt(i)), x = replay(m.before, [bm])[0]; if (!x) return false;
  if (a >= 1 && b < 1) return x.san.endsWith("#") || b < .97;
  return a > .5 && !!x.captured && x.captured !== "p" && VALUE[x.captured] - exchange(x.after, x.to) >= 3 && SCORE(a) - SCORE(b) >= 3 && b >= .5 && b < .97 && !(m.captured && m.to === x.to);
}
function kindAt(i) {
  const m = G.moves[i - 1], bm = bmAt(i), alt = G.g.rv?.alt[i - 1] || null, sig = `${bm}|${alt}|${G.book?.n}|${wpAt(i - 1)}|${wpAt(i)}|${i > 1 ? wpAt(i - 2) : ""}`, hit = G.kinds[i]; if (hit?.sig === sig) return hit.k;
  const wa = steep(mineAt(i) ? wpAt(i) : 1 - wpAt(i));
  const k = rate({ m, prev: G.moves[i - 2], loss: costAt(i), wa, isBest: bestAt(i), alt: alt && alt.map(steep), best: bm && !bestAt(i) ? replay(m.before, [bm])[0] : null, inBook: i <= (G.book?.n || 0), bad: badAt(i), foeSlip: i > 1 && costAt(i - 1) >= .09, skipped: skippedAt(i) });
  G.kinds[i] = { sig, k }; return k;
}
/** 值得停下來看的一步：開局譜走完、任一方的好棋和失誤，或對方失誤後抓到機會 */
const keyAt = i => i > 0 && (i === G.book?.n || heavy(kindAt(i)) || ["brill", "great", "tricky"].includes(kindAt(i)) || i > 1 && kindAt(i) === "best" && heavy(kindAt(i - 1)) && G.moves[i - 1].to !== G.moves[i - 2].to);
/** 開局譜走完的那一步。書的圖示只標在這裡，前面的步只換底色 */
const bookEnd = () => { for (let i = G.book?.n || 0; i > 0; i--) if (kindAt(i) === "book") return i; return 0; };
const markAt = i => { const k = kindAt(i); return k === "book" ? i === bookEnd() ? k : "" : keyAt(i) ? k : ""; };
/** 開局譜檔案不小，打開回顧才載入 */
let bookLib; const loadBook = () => bookLib ||= import("./openings.js").then(m => m.book, () => { bookLib = null; return () => ({ n: 0, names: [""] }); });
/** 細算的規則改過就把 FINE 加一，舊的結果會在打開時重算 */
const FINE = 2, graded = g => !!g.rv?.line && !g.rv.busy && g.rv.v === FINE, partial = new WeakMap();  // 算到一半離開，下次接著算
/** 打開回顧時在背景把整盤細算一次：每個局面的分數、首選和次佳走法。算完存起來，下次就不用再算 */
async function fillBest(s) {
  const g = s.g, n = s.moves.length; if (s.filling || s.book && graded(g)) return;
  s.filling = true; const live = () => G === s && page === "games";
  try {
    s.book ||= (await loadBook())(new Chess().fen() === g.start ? s.moves : []); if (live()) drawGame({ still: true });
    if (graded(g)) return;
    const rv = s.rv = g.rv?.busy && g.rv.v === FINE ? g.rv : partial.get(g) || { wp: [], bm: [], alt: [], busy: 1, v: FINE }, depth = Math.max(opts.depth, 14); partial.set(g, rv); if (!rv.wp.length) judge?.fresh();
    while (rv.wp.length <= n) {
      if (!live()) return;
      const k = rv.wp.length, fen = k ? s.moves[k - 1].after : g.start, r = plainer(fen, await ask(fen, depth, true)), w = winp(r), me = fen.split(" ")[1] === g.me;
      rv.wp.push(+(me ? w : 1 - w).toFixed(4)); rv.bm.push(r.pv[0] || ""); rv.alt.push(r.second ? [w, winp(r.second)].map(x => +x.toFixed(4)) : 0);
      if (live() && s.sum) { const e = $(".tally .acc"); if (e) $(".total .busy-text").textContent = `引擎細看中 ${Math.round(k / n * 100)}%`; }
    }
    g.rv = rv; g.bm = undefined;
    rv.line ||= {};
    // 改了一步的分數，隔壁那步可能也變可疑，所以找到沒有為止
    for (;;) {
      if (!live()) return;
      const i = s.moves.findIndex((_, k) => !rv.line[k + 1] && WEAK.includes(kindAt(k + 1))) + 1; if (!i) break;
      const m = s.moves[i - 1], me = m.color === g.me, a = plainer(m.before, await ask(m.before, depth + 2, true)), b = await ask(m.after, depth + 2, true); if (!live()) return;
      const wa = winp(a), wb = 1 - winp(b); rv.wp[i - 1] = +(me ? wa : 1 - wa).toFixed(4); rv.wp[i] = +(me ? wb : 1 - wb).toFixed(4); rv.bm[i - 1] = a.pv[0] || ""; if (a.second) rv.alt[i - 1] = [wa, winp(a.second)].map(x => +x.toFixed(4));
      const cut = x => ({ cp: x.cp, mate: x.mate, pv: x.pv.slice(0, 8) }); rv.line[i] = [cut(a), cut(b)];
      const bad = badAt(i); if (bad && a.pv[0] !== uci(m) && winp(a) - (1 - winp(b)) >= .1) retell(bad, a, b, m, s.moves[i - 2]);
    }
    delete rv.busy; G.kinds = []; said.clear(); studied.clear(); await saveGame(user, g); if (live() && !scrub) drawGame({ still: true });
  } catch {} finally { s.filling = false; }
}
/** 細算之後，失誤的正解跟著更新，回顧和練習看到的才會是同一步 */
function retell(bad, a, b, m, prev) {
  const pv = replay(m.before, a.pv.slice(0, 9)); if (!pv.length || bad.best === uci(pv[0]) || a.mate > 0) return;
  Object.assign(bad, { pv: pv.map(uci), best: uci(pv[0]), bestSan: pv[0].san, line: drillLine(pv, false), ref: replay(m.after, b.pv.slice(0, 8)).map(uci) });
  reclassify(bad, prev);
}
const studied = new Map(), studyKey = i => G.g.id + ":" + i;
/** 說明和後續要用的走法，看到那一步才算；可疑的步算深一點 */
async function study(i) {
  const s = G, m = s.moves[i - 1], key = studyKey(i); if (!m || studied.has(key)) return studied.get(key);
  const bad = badAt(i), k = kindAt(i), v = {};
  if (bad) Object.assign(v, { pv: bad.pv, after: bad.ref });
  else {
    const deep = Math.max(opts.depth, 14) + (WEAK.includes(k) ? 2 : 0), kept = s.g.rv?.line?.[i];
    const top = kept?.[0] || plainer(m.before, await ask(m.before, deep, true)); v.top = top; v.pv = top.pv.slice(0, 8);
    if (top.pv[0] === uci(m)) { v.after = v.pv.slice(1); if (s.g.rv && WEAK.includes(k)) s.g.rv.bm[i - 1] = uci(m); }
    else { v.next = kept?.[1] || await ask(m.after, deep); v.after = v.next.pv.slice(0, 8); }
  }
  studied.set(key, v); return v;
}
const flipped = s => ({ cp: -s.cp, mate: s.mate == null ? null : -s.mate });
/** 走得不好的一步，說清楚錯在哪 */
function whyBad(m, prev, v, bad, mine, k) {
  const better = replay(m.before, v.pv), ref = replay(m.after, v.after); if (!better.length) return { text: "" };
  const c = bad || (v.next ? classify(m, v.top, flipped(v.next), better, ref, prev) : null);
  const other = c?.cats[0] === "other", lead = `${better[0].san} 比較好：${describe([prev, ...better].filter(Boolean), prev ? 1 : 0, true)}`;
  // 錯過機會：講漏掉了什麼，不講自己哪裡沒顧好
  if (k === "lost") { const t = c?.miss && !/連續戰術/.test(c.miss) ? c.miss : lead; return { better: better[0], text: mine ? t : flipYou(t) }; }
  let why = c?.why || "", threat = /^(a:|into|left)/.test(c?.cats[0] || "") || /^對手接著走/.test(why);
  if (/^較好的走法是|連續戰術/.test(why)) { const cut = removal(ref); if (cut) { why = `對手${cut.text}。`; threat = true; } }
  // 「一串連續戰術」太籠統，改說關鍵的那一步
  if (/連續戰術/.test(why)) { const hit = !better[0].captured && ref[0] && /可以先|對手從/.test(why); why = hit ? `對手接著走 ${ref[0].san}：${describe([m, ...ref], 1, true)}` : ""; threat = !!hit; }
  // 沒有明顯戰術，但走完馬上被賺子
  if ((!why || /^較好的走法是/.test(why)) && ref[0]?.captured && exchange(m.after, ref[0].to) > 0) { const w = exchange(m.after, ref[0].to), x = `${ref[0].to} 的${NAME[ref[0].captured]}`; why = `對手可以 ${ref[0].san} 吃掉 ${x}${w < VALUE[ref[0].captured] ? "，換完還是有賺" : ""}。${better[0].san} 比較好。`; threat = true; }
  if (!mine) why = flipYou(why);
  return { better: better[0], threat: threat && ref[0], text: !why || /^較好的走法是/.test(why) ? lead : other ? why + lead : why.includes(better[0].san) ? why : `${why}${better[0].san} 比較好。` };
}
const flipYou = t => t.replace(/對手|你/g, w => w === "你" ? "對手" : "你");
const said = new Map();
/** 開局名稱做成按鈕，點了有解釋 */
const openingLink = i => { const n = G.book?.names[Math.min(i, G.book.n)]; if (!n) return ""; const o = opening(n); return `<button type="button" class="term" data-act="opening" data-i="${Math.min(i, G.book.n)}">${esc(o.zh)}${o.tail ? `（${esc(o.tail)}）` : ""}</button>`; };
function bookText(i) {
  const b = G.book; if (!b?.n || i > b.n + 1) return "";
  if (i === b.n + 1) return b.n > 2 ? "從這步開始離開開局譜。" : "";
  return b.names[i] && b.names[i] !== b.names[i - 1] ? `這是${openingLink(i)}。` : i === b.n && b.names[i] ? `下的是${openingLink(i)}。` : "";
}
const standing = k => ["brill", "great", "best", "book"].includes(k) ? true : WEAK.includes(k) ? false : "ok";
/** 好棋多說一句：好在哪裡 */
function praise(k, m, alt, i) {
  if (k === "book") return "";
  const f = m.color === G.g.me ? "你" : "對手";
  if (k === "brill") { const s = sacrifice(m); return s ? `棄掉 ${s.square} 的${NAME[s.type]}，對方吃了也討不到便宜。` : ""; }
  if (k === "great" && alt) return alt[1] >= .7 ? `換別的走法，${f}的優勢會少一截。` : alt[0] >= .7 ? `只有這步能讓${f}${i > 1 && steep(mineAt(i) ? wpAt(i - 2) : 1 - wpAt(i - 2)) >= .65 ? "保住" : "取得"}優勢。` : alt[1] < .3 ? `只有這步能讓${f}撐住局面。` : `其他走法都差一截。`;
  if (k !== "tricky") return "";
  const t = trap(m, G.moves[G.moves.indexOf(m) - 1]), s = t === "sac" && sacrifice(m);
  return s ? `放著 ${s.square} 的${NAME[s.type]}讓對方吃，要算清楚才敢吃。` : "";
}
/** 主線上一步的說明。後面接的是引擎的後續，不是實戰，免得拿對手的錯棋當依據 */
function told(i, k, v) {
  const m = G.moves[i - 1], prev = G.moves[i - 2], t = describe([prev, m, ...(v?.after ? replay(m.after, v.after) : [])].filter(Boolean), prev ? 1 : 0, standing(k));
  return ["brill", "tricky"].includes(k) && /棄|討得回來|沒有更好|不怕/.test(t) ? "" : t;
}
const saidId = (i, k, v) => studyKey(i) + k + !!v;
function comment(i) {
  const m = G.moves[i - 1], bad = badAt(i), k = kindAt(i), v = studied.get(studyKey(i)) || bad && { pv: bad.pv, after: bad.ref }, weak = WEAK.includes(k), id = saidId(i, k, v);
  if (said.has(id)) return said.get(id);
  const o = weak ? v ? whyBad(m, G.moves[i - 2], v, bad, mineAt(i), k) : { text: bad?.why || "看一下哪裡不對…" } : { text: praise(k, m, (G.g.rv?.alt[i - 1] || null)?.map(steep), i) + told(i, k, v) };
  if (weak && !v && /連續戰術|^較好的走法是/.test(o.text)) o.text = "看一下哪裡不對…";
  said.set(id, o); return o;
}

/* ---------- 後續變化：說明、最佳、自己試走 ---------- */
function openLine(kind) {
  halt(); const i = G.i, m = G.moves[i - 1], v = m && studied.get(studyKey(i)); if (!v) return;
  const moves = kind === "best" ? replay(m.before, v.pv) : replay(m.after, v.after); if (!moves.length) return;
  const lead = kind === "best" ? G.moves[i - 2] : m; G.line = { kind, moves, lead, j: 1, wp: wpAt(kind === "best" ? i - 1 : i) };
  moveSound(moves[0]); drawGame({ slide: true });
}
const seekLine = j => { const L = G.line; if (j < 1) { G.line = null; return drawGame(); } const was = L.j; L.j = Math.min(L.moves.length, j); if (was === L.j) return; moveSound(L.moves[L.j - 1]); drawGame({ slide: was === L.j - 1 }); };
/** 在棋盤上自己走一步：引擎馬上評價，可以一直走下去 */
async function tryHere(m, dropped) {
  halt(); const s = G; if (s.sum) return;
  if (!s.line && s.moves[s.i]?.san === m.san) return seek(s.i + 1, dropped);
  const old = s.line, base = old ? old.moves.slice(0, old.j) : [], L = s.line = { kind: "try", moves: [...base, m], lead: old ? old.lead : s.moves[s.i - 1], j: base.length + 1, wp: old?.wp ?? wpAt(s.i), notes: { ...(old?.notes || {}) }, wps: { ...(old?.wps || {}) } }, j = L.j;
  delete L.notes[j]; delete L.wps[j]; moveFeel(m); drawGame({ slide: !dropped });
  try {
    const top = plainer(m.before, await ask(m.before, opts.depth, true)), next = await ask(m.after, opts.depth), loss = steep(winp(top)) - steep(1 - winp(next)), mine = m.color === s.g.me;
    const k = /#/.test(m.san) || top.pv[0] === uci(m) ? "best" : byLoss(loss), prev = L.moves[j - 2] || L.lead;
    const w = WEAK.includes(k) ? whyBad(m, prev, { top, next, pv: top.pv.slice(0, 8), after: next.pv.slice(0, 8) }, null, mine, k) : { text: describe([prev, m].filter(Boolean), prev ? 1 : 0, k === "best") };
    L.notes[j] = { k, ...w }; L.wps[j] = mine ? 1 - winp(next) : winp(next);
  } catch { L.notes[j] = { k: "", text: "引擎沒有回應，再走一次試試。" }; }
  if (G === s && s.line === L && page === "games") drawGame();
}

/* ---------- 播放 ---------- */
const halt = () => { if (G?.timer) { clearTimeout(G.timer); G.timer = 0; G.play = false; return true; } };
/** 一步一步播到 to。慢速是播放鍵，快速是跳到下一個重點 */
function runTo(to, ms, play) {
  halt(); G.line = null; G.play = !!play;
  G.to = to; const s = G, step = () => {
    if (G !== s || page !== "games") return;
    if (G.i >= to) { G.timer = 0; G.play = false; return drawGame(); }
    G.i++; moveSound(G.moves[G.i - 1]); if (G.i >= to) { G.timer = 0; G.play = false; return drawGame({ slide: true }); }
    G.timer = setTimeout(step, ms); drawGame({ slide: true, quick: G.i < to && !play });
  };
  s.timer = setTimeout(step, G.i || play ? 0 : 600);
}
/** 一步一步播到下一個重點；播到一半再按一次就直接到 */
function toKey() {
  if (G.timer) { const to = G.to; halt(); G.i = to; return drawGame({}); }
  const k = nextKey(); if (k) runTo(k, Math.max(260, Math.min(560, 9000 / (k - G.i))));
}
/** 從總結點數字進來時（G.only），只在那一類裡面跳 */
const nextKey = () => { if (G.only) return G.only.list.find(k => k > G.i) || 0; for (let k = G.i + 1; k <= G.moves.length; k++) if (keyAt(k)) return k; return G.i < G.moves.length ? G.moves.length : 0; };

/* ---------- 棋盤上的箭頭 ----------
   紅：對手的反擊；橘：這步的用意，或同一格的其他攻守；綠：比較好的走法，失誤一定會畫 */
function moveView(m, k, say) {
  if (!say) return { arrows: [] };
  if (!WEAK.includes(k)) return { arrows: ideaArrows(m, say.text).map(a => [a, ORANGE]) };
  const better = say.better ? [[uci(say.better), LIME]] : [];
  if (say.threat) { const t = threatArrows(m, say.threat); return { hot: t.hot, arrows: [...t.side.map(a => [a, ORANGE]), [t.main, RED], ...better] }; }
  return { arrows: better };
}
const lineView = (at, note, k) => note ? moveView(at, k, note) : { arrows: G.line.kind === "try" ? [] : ideaArrows(at, describe([G.line.lead, ...G.line.moves].filter(Boolean), (G.line.lead ? 1 : 0) + G.line.j - 1, true)).map(a => [a, ORANGE]) };
/** 棋局結束時，在兩個國王旁標出勝負 */
const kings = (fen, win) => new Chess(fen).board().flat().filter(p => p?.type === "k").map(p => [p.square, win === "=" ? "draw" : p.color === win ? "win" : "lose"]);

/* ---------- 畫面 ---------- */
const SCORE = w => Math.log(Math.max(.001, Math.min(.999, w)) / (1 - Math.max(.001, Math.min(.999, w)))) / .368208;
/** 白方視角的分數，跟一般棋站一樣：正的是白方好，1 分大約是一個兵 */
function scoreText(mine, sign = true) {
  const w = G.g.me === "w" ? mine : 1 - mine, s = SCORE(w); if (w >= 1 || w <= 0) return (sign ? (w ? "+" : "−") : "") + "M";
  const n = Math.abs(s); return (sign ? (s >= 0 ? "+" : "−") : "") + (n >= 10 ? Math.round(n) : n.toFixed(1));
}
/** 內容沒變就不重畫，按到一半的按鈕和捲動位置才不會跑掉 */
const put = (sel, html) => { const e = $(sel); if (e && e._h !== html) { e.innerHTML = html; e._h = html; } return e; };
const moveBtn = i => { const k = markAt(i); return `<button data-act="seek" data-i="${i}" class="${k ? "k-" + k : ""}${!G.line && i === G.i ? " on" : ""}">${k ? badgeIcon(k) : ""}<span>${esc(G.moves[i - 1].san)}</span></button>`; };
const narrow = matchMedia("(max-width:720px)");
const wideList = matchMedia("(min-width:1181px),(min-width:900px) and (min-height:501px) and (orientation:landscape)");
function moveRows() {
  const f = G.g.start.split(" "), x0 = f[1] === "w" ? 0 : 1, num = +f[5], L = G.line; let h = "", row = -1;
  const alt = L && `<div class="var">${L.moves.map((m, k) => { const [, c, , , , n] = m.before.split(" "); return `${c === "w" ? `<i>${n}.</i>` : k ? "" : `<i>${n}…</i>`}<button data-act="lseek" data-i="${k + 1}"><span>${esc(m.san)}</span></button>`; }).join("")}</div>`;
  if (L && !wideList.matches) return alt;
  if (L && !G.i) h += alt;
  G.moves.forEach((m, k) => {
    const n = k + x0; if (n % 2 === 0) { h += `<span>${num + n / 2}.</span>`; row = n; } else if (!k) { h += `<span>${num}.</span><span>…</span>`; }
    h += moveBtn(k + 1);
    if (L && (n % 2 || k === G.moves.length - 1) && (G.i === k + 1 || n % 2 && G.i === k)) h += (n % 2 ? "" : "<span></span>") + alt;
  });
  if (G.g.result !== "?") h += `<span class="end">${G.g.result === "和" ? "½-½　和局" : `${(G.g.result === "勝") === (G.g.me === "w") ? "1-0" : "0-1"}　${G.g.result === "勝" ? "你贏了" : "你輸了"}`}</span>`;
  return h;
}
/** 圖上的點靠太近時往兩邊推開，至少留一點縫，順序不變。回傳每個點的水平位置（%） */
function spreadDots(list, n, width) {
  const w = Math.max(120, width || 330), pad = 5, gap = Math.min(10, (w - pad * 2) / Math.max(1, list.length - 1)), groups = [];
  for (const i of list) {
    let g = { items: [i], x: i / n * w };  // x：這一群的中心
    for (let p; (p = groups.at(-1)) && g.x - (g.items.length - 1) * gap / 2 - (p.x + (p.items.length - 1) * gap / 2) < gap;) { groups.pop(); const a = p.items.length, b = g.items.length, items = [...p.items, ...g.items]; g = { items, x: items.reduce((t, k) => t + k / n * w, 0) / (a + b) }; }
    const half = (g.items.length - 1) * gap / 2; g.x = Math.max(pad + half, Math.min(w - pad - half, g.x)); groups.push(g);
  }
  return new Map(groups.flatMap(g => g.items.map((i, k) => [i, (g.x + (k - (g.items.length - 1) / 2) * gap) / w * 100])));
}
function graph(box) {
  const at = spreadDots(G.moves.map((_, k) => k + 1).filter(keyAt), G.g.wp.length - 1, box?.clientWidth);
  // 點推開多少，曲線就跟著移多少，點才會剛好在線上。G.xs：每一步的水平位置（%）
  const g = G.g, n = g.wp.length - 1, stops = [[0, 0], ...at].concat(at.has(n) ? [] : [[n, 100]]), xs = G.xs = []; for (let k = 0, j = 0; k <= n; k++) { while (j < stops.length - 2 && k > stops[j + 1][0]) j++; const [a, x] = stops[j], [b, y] = stops[j + 1] || [a + 1, x]; xs.push(x + (y - x) * (k - a) / (b - a)); }
  const pts = g.wp.map((_, k) => [steep(wpAt(k)), k]).map(([w, k]) => `${xs[k].toFixed(2)},${(40 - w * 40).toFixed(1)}`).join(" "), [top, low] = g.me === "w" ? ["#25211d", "#f1e7d3"] : ["#f1e7d3", "#25211d"];
  return `<svg class="graph" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="你的勝率走勢，左右拖可以翻看" style="background:${top}"><polygon points="0,40 ${pts} 100,${(40 - steep(wpAt(n)) * 40).toFixed(1)} 100,40" fill="${low}"/><path d="M0 20H100" stroke="#8a8177" vector-effect="non-scaling-stroke"/></svg>${G.moves.map((_, k) => at.has(k + 1) ? `<u data-i="${k + 1}" title="${esc(G.moves[k].san)} ${KIND[kindAt(k + 1)][1]}" style="left:${at.get(k + 1).toFixed(2)}%;top:clamp(5px,${((1 - steep(wpAt(k + 1))) * 100).toFixed(1)}%,calc(100% - 5px));background:${TONE[kindAt(k + 1)]}"></u>` : "").join("")}`;
}
const START = { p: 8, n: 2, b: 2, r: 2, q: 1 }, WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9 };
/** 名字、等級分、吃掉的子和子力差 */
function drawWho(fen) {
  const g = G.g, left = { w: {}, b: {} }; for (const c of fen.split(" ")[0]) if (/[a-z]/i.test(c)) { const s = c === c.toLowerCase() ? "b" : "w", t = c.toLowerCase(); left[s][t] = (left[s][t] || 0) + 1; }
  const sum = s => Object.entries(WORTH).reduce((n, [t, v]) => n + (left[s][t] || 0) * v, 0);
  const turn = G.i < G.moves.length ? G.moves[G.i].color : "", time = side => { const s = clockAt(side, G.i); return s == null ? "" : `<time class="${side === turn && !G.sum ? "on" : ""}" title="剩餘時間">${clockText(s)}</time>`; };
  const row = (side, name, elo) => { const foe = side === "w" ? "b" : "w", d = sum(side) - sum(foe); return `<i class="side-${side}"></i><b>${esc(name)}</b>${elo ? `<small>${elo}</small>` : ""}<span class="caps">${Object.keys(START).map(t => { const n = Math.max(0, START[t] - (left[foe][t] || 0)); return n ? `<span>${`<i class="pc-${foe}${t}"></i>`.repeat(n)}</span>` : ""; }).join("")}${d > 0 ? `<em>+${d}</em>` : ""}</span>${time(side)}`; };
  put("#who-foe", row(g.me === "w" ? "b" : "w", g.opp, g.oppElo)); put("#who-me", row(g.me, g.acct || user || "你", g.elo));
}
function drawBar(w, end) {
  const e = $(".ebar"), me = G.g.me, up = w >= .5; if (!e) return;
  e.className = `ebar ${me === "w" ? "mw" : "mb"}${up ? " up" : ""}`; e.style.setProperty("--w", (end ? w : Math.max(.03, Math.min(.97, steep(w)))) * 100 + "%");
  e.setAttribute("aria-label", `你的勝率 ${end ? pct(w) : odds(w)}`); e.title = `你的勝率 ${end ? pct(w) : odds(w)}`; e.lastChild.textContent = end || scoreText(w, narrow.matches);
}
const NAV = { first: "M6 5v14M19 5l-8 7 8 7", prev: "M15 5l-7 7 7 7", play: "M8 5l11 7-11 7z", pause: "M8 5v14M16 5v14", next: "M9 5l7 7-7 7", last: "M18 5v14M5 5l8 7-8 7" };
const navBtn = (act, label, on, ic = act) => `<button class="arrow n-${act}" data-act="${act}" aria-label="${label}" title="${label}"${on ? "" : " disabled"}><svg viewBox="0 0 24 24"><path d="${NAV[ic]}"/></svg></button>`;
const LOOK = Object.fromEntries(Object.entries({ why: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>', best: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.3l2.7 2.7L16 9.5"/>', go: '<path d="M5 12h14M13 6l6 6-6 6"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>' }).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`]));
const LEGEND = `<button data-act="kinds"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/></svg><span>符號說明</span></button>`;
const gameExtra = g => `<div class="row more">${PLAY}${todo(g) ? `<button data-act="filter" data-f="game:${esc(g.id)}">${ICON.drill}<span>練習失誤</span></button>` : ""}${/^https:\/\//.test(g.url) ? `<a class="btn" href="${esc(g.url)}" title="在 ${/lichess/.test(g.url) ? "lichess" : "chess.com"} 看這盤棋" target="_blank" rel="noopener">${ICON.game}<span>看原局</span></a>` : ""}${LEGEND}</div>`;

function drawGame({ slide, quick } = {}) {
  const { g, moves, i, line: L } = G, page0 = $(".split.rev"); if (!page0) return;
  if (page0.classList.contains("sum") !== !!G.sum) { board = null; main.innerHTML = gamePage(); }
  board ||= new Board($("#board"), { orient: g.me, onMove: tryHere });
  fillBest(G);
  const m = moves[i - 1], at = L ? L.moves[L.j - 1] : m, note = L?.notes?.[L.j], k = L ? L.kind === "try" ? note?.k || "" : L.kind === "best" && L.j === 1 ? "best" : "" : m ? kindAt(i) : "";
  const wp = L ? L.wps?.[L.j] ?? L.wp : wpAt(i), v = m && studied.get(studyKey(i)), rush = quick && (WEAK.includes(k) || !said.has(saidId(i, k, v)) && performance.now() - lastQuick < 120), say = !L && m && !rush ? comment(i) : null;
  if (quick) lastQuick = performance.now();  // 滑得快時不算說明，停下來再補，畫面才跟得上
  const tint = k ? "t-" + k : "", view = G.sum || rush ? { arrows: [] } : L ? lineView(at, note, k) : m ? moveView(m, k, say) : { arrows: [] };
  const end = !G.sum && at && (L ? new Chess(at.after).isCheckmate() ? at.color : "" : i === moves.length ? { 勝: g.me, 負: g.me === "w" ? "b" : "w", 和: "=" }[g.result] : "");
  board.set(at ? at.after : g.start, { movable: !G.sum, marks: at && !tint ? [at.from, at.to] : [], tint: { ...(tint && !G.sum ? { [at.from]: tint, [at.to]: tint } : at ? { [at.from]: "last", [at.to]: "last" } : {}), ...(view.hot ? { [view.hot]: "t-hot" } : {}) }, badge: k && !G.sum && (L || k !== "book" || i === bookEnd()) ? [at.to, k] : null, badges: end ? kings(at.after, end) : [], from: at && slide ? uci(at) : undefined, arrows: view.arrows });
  const over = !L && i === moves.length, chip = over && g.result !== "?" ? (g.result === "和" ? "½-½" : (g.result === "勝") === (g.me === "w") ? "1-0" : "0-1") : scoreText(wp), white = over ? 1 : SCORE(g.me === "w" ? wp : 1 - wp) >= 0;
  drawWho(at ? at.after : g.start); drawBar(over ? { 勝: 1, 負: 0, 和: .5 }[g.result] ?? wp : wp, over && g.result !== "?" ? chip : "");
  if (G.sum) return drawSum();
  if (!$("#panel .coach")) $("#panel").innerHTML = `<div class="head"><button class="arrow" data-act="back" aria-label="返回"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h2>對局回顧</h2><span class="mute">${g.result}</span>${MORE}</div>
    <div class="info"><div class="coach"></div></div><div class="look"></div><div class="strip"><div class="moves line"></div></div>
    <div class="scrub"><div></div><i class="now"></i></div><div class="bar-main"></div><div class="extra">${gameExtra(g)}</div>`;
  const last = L && L.j === L.moves.length, gain = last && L.kind !== "try" && !new Chess(at.after).isGameOver() ? balance(at, g.me) : null, all = L ? [L.lead, ...L.moves].filter(Boolean) : [];
  const title = L ? L.kind === "try" ? `${badgeIcon(k)}<span>${esc(at.san)} ${k ? KIND[k][1] : "，引擎看一下…"}</span>` : L.kind === "best" && L.j === 1 ? `${badgeIcon("best")}<span>${esc(at.san)} 是最佳走法</span>` : `<span class="idea">${LOOK.why}</span><span>${L.j === 1 ? "接著走" : "再來"} ${esc(at.san)}</span>`
    : m ? `${badgeIcon(k)}<span>${mineAt(i) ? "" : "對手 "}${esc(m.san)} ${k === "book" && i === bookEnd() ? "是開局譜的最後一步" : KIND[k][1]}</span>` : `<span>開局，你執${g.color}</span>`;
  const text = L ? L.kind === "try" ? linkTerms(plain(note?.text || "")) : linkTerms(plain(describe(all, all.length - L.moves.length + L.j - 1, true))) + (gain == null ? "" : gain ? `走到這裡，${gain > 0 ? "你" : "對手"}的子力多 ${Math.abs(gain)} 分。` : "走到這裡，雙方子力相當。")
    : m ? bookText(i) + (say ? linkTerms(plain(say.text)) : "") : "按「下一個」從第一步播到重點，或用下面的按鈕一步一步看。棋盤上的子也可以自己動，試試別的走法。";
  put(".coach", `<div class="call">${title}<small class="${white ? "w" : "b"}">${chip}</small></div><p class="say">${text}</p><p class="odds">${m && !L ? over ? closing(m) : `你的勝率 ${odds(wpAt(i - 1))} → <b>${odds(wpAt(i))}</b>${spentAt(i) ? `<span>${spentAt(i)}</span>` : ""}` : ""}</p>`);
  const only = G.only, nth = only ? only.list.indexOf(i) + 1 : 0;
  put("#panel .head h2", only ? `${only.c === g.me ? "你" : "對手"}的「${KIND[only.k][0]}」　${nth ? `${nth} / ${only.list.length}` : `共 ${only.list.length} 步`}` : "對局回顧");
  const nk = nextKey(), b = (act, label, ic, on, cls = "", ex = "") => `<button data-act="${act}"${ex} class="${cls}"${on ? "" : " disabled"}>${LOOK[ic]}<span>${label}</span></button>`;
  if (!quick || !$(".look").innerHTML) put(".look", L ? `${navBtn("prev", "上一步", true)}${navBtn("next", "下一步", !last)}${b("unline", "回到對局", "ok", true, "primary")}`
    : `${m && i < moves.length ? b("line", "說明", "why", v?.after?.length, "", ` data-k="why"`) : ""}${m && ["good", "ok", "tricky", ...WEAK].includes(k) ? b("line", "最佳", "best", v?.pv?.length && v.pv[0] !== uci(m), "", ` data-k="best"`) : ""}${nk ? b("jump", "下一個", "go", true, WEAK.includes(k) && !narrow.matches ? "" : "primary") : only ? b("back", "回總結", "ok", true, "primary") : `${todo(g) ? b("filter", "練習失誤", "go", true, "", ` data-f="game:${esc(g.id)}"`) : ""}${b("back", "回總結", "ok", true, "primary")}`}`);
  put(".moves", moveRows().replaceAll(' on"', '"'));
  const box = $(".moves"); box.querySelector(".on")?.classList.remove("on");
  const on = box.querySelector(L ? `[data-act=lseek][data-i="${L.j}"]` : `[data-act=seek][data-i="${i}"]`); on?.classList.add("on");
  if (on) { const p = on.offsetParent === box ? on : on.parentElement, y = p.offsetTop, x = on.offsetLeft; if (y < box.scrollTop + 30 || y + p.offsetHeight > box.scrollTop + box.clientHeight - 30) box.scrollTop = y - box.clientHeight / 2 + 17; if (!spin?.moved) middle(box, on, slide); } else if (!L && !spin?.moved) box.scrollTo(0, 0);
  put(".scrub>div", graph($(".scrub>div"))); const now = $(".now"); now.style.left = G.xs[i] + "%"; now.style.setProperty("--k", TONE[m ? kindAt(i) : "good"]); now.style.setProperty("--y", (1 - steep(wpAt(i))) * 100 + "%");
  put(".bar-main", `${navBtn("first", "第一步", L || i > 0)}${navBtn("prev", "上一步", L || i > 0)}${navBtn("play", G.play ? "暫停" : "播放", G.play || !L && i < moves.length, G.play ? "pause" : "play")}${navBtn("next", "下一步", L ? !last : i < moves.length)}${navBtn("last", "最後一步", !L && i < moves.length)}`);
  syncBar(); keepHash(); if (!quick && !G.timer) tell($(".coach").innerText.replace(/\s+/g, " "));
  if (m && !L && !v && !quick) studySoon();
}
/** 總結頁：這盤的重點、雙方精準度、各種棋各走了幾步 */
/** 最後一步：盤面沒有將死也沒有和棋時，說明棋局是怎麼停的 */
const closing = m => { const c = new Chess(m.after); return c.isCheckmate() || c.isStalemate() ? "" : G.g.result === "和" ? "雙方和棋，棋局結束。" : G.g.result === "?" ? "棋譜到這裡結束。" : "盤面沒有將死，是認輸或時間到。"; };
function drawSum() {
  const { g, moves } = G, ready = graded(g), n = { w: {}, b: {} }, acc = { w: [], b: [] }, part = { w: {}, b: {} };
  moves.forEach((m, k) => { const t = kindAt(k + 1); n[m.color][t] = (n[m.color][t] || 0) + 1; acc[m.color].push(Math.max(0, Math.min(100, 103.1668 * Math.exp(-4.354 * Math.max(0, lossAt(k + 1))) - 3.1669))); (part[m.color][phaseOf(m.before)] ||= []).push(acc[m.color].at(-1)); });
  const foe = g.me === "w" ? "b" : "w", avg = c => acc[c].length ? (acc[c].reduce((a, b) => a + b, 0) / acc[c].length).toFixed(1) : "–";
  const slips = moves.map((m, k) => k + 1).filter(k => mineAt(k) && heavy(kindAt(k))).sort((a, b) => costAt(b) - costAt(a)), top = slips[0], num = k => +moves[k - 1].before.split(" ")[5];
  const talk = top ? `最關鍵的是第 ${num(top)} 手 <b>${esc(moves[top - 1].san)}</b>，你的勝率從 ${odds(wpAt(top - 1))} 變成 ${odds(wpAt(top))}。` : g.result === "負" ? "這盤你沒有單一的大失誤，是慢慢累積輸掉的。" : "這盤你沒有明顯的失誤，走得很穩。";
  if (!$("#panel .total")) $("#panel").innerHTML = `<div class="head"><button class="arrow" data-act="back" aria-label="返回"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h2>${g.result}　對 ${esc(g.opp)}</h2>${MORE}</div><div class="info total"><div class="coach"><p class="say"></p></div><div class="mini-graph"></div><div class="tally"></div><p class="mute busy-text"></p><div class="tally parts"></div><p class="mute from"></p></div><div class="bar-main"><button class="primary" data-act="review">開始回顧</button></div><div class="extra">${gameExtra(g)}</div>`;
  put(".total .say", talk + (todo(g) ? `有 ${todo(g)} 步排進練習。` : "")); put(".mini-graph", graph($(".mini-graph")));
  put(".tally", `<span></span><b>你</b><span></span><b>對手</b><span>精準度</span><b class="acc">${avg(g.me)}</b><span></span><b class="acc">${avg(foe)}</b>${Object.keys(KIND).map(t => { const wait = !ready, num = c => { const k = n[c][t] || 0, who = c === g.me ? "你" : "對手"; return `<button class="k-${t}" data-act="only" data-k="${t}" data-c="${c}" aria-label="看${who}的${KIND[t][0]}，${k} 步"${wait || !k ? " disabled" : ""}>${wait ? "…" : k}</button>`; }; return `<button class="name" data-act="kinds" title="${KIND[t][2]}">${KIND[t][0]}</button>${num(g.me)}${badgeIcon(t)}${num(foe)}`; }).join("")}`);
  const mean = a => a?.length ? a.reduce((x, y) => x + y, 0) / a.length : null, mark = a => { const v = mean(a); return v == null ? `<em>–</em>` : badgeIcon(v >= 95 ? "best" : v >= 88 ? "good" : v >= 78 ? "ok" : v >= 65 ? "slip" : v >= 50 ? "miss" : "blunder"); };
  $(".busy-text").hidden = ready; put(".from", `${esc(g.date)}，執${g.color}，${G.book?.n ? openingLink(G.book.n) || esc(opName(g.opening)) : esc(opName(g.opening))}`);
  put(".parts", PHASES.map(f => `<span>${f}</span>${mark(part[g.me][f])}<span></span>${mark(part[foe][f])}`).join(""));
  syncBar(); keepHash();
}
/** 從總結進到棋盤。多留一筆紀錄，瀏覽器的返回也會先回總結 */
function enter(i) { G.sum = false; G.i = i; history.pushState({ game: 1, rev: 1, n: depth() + 1 }, "", gameHash()); }
/** 停在一步上才算，快速翻頁時不排隊；算完順便先算下一步 */
let studyTimer;
function studySoon() {
  clearTimeout(studyTimer); const s = G, i = G.i;
  studyTimer = setTimeout(async () => {
    try { await study(i); if (G === s && page === "games" && !scrub && !s.sum) { if (G.i === i && !G.line) drawGame(); if (G.i === i && i < s.moves.length) await study(i + 1); } } catch {}
  }, 160);
}
/** 在勝率圖上拖：棋盤和說明跟著換 */
let scrub = null;
/** 圓點擠在一起時，選離手指最近的那個 */
/** 圖上這個水平位置（0～1）是第幾步 */
const stepAt = f => { let b = 0; G.xs.forEach((x, k) => { if (Math.abs(x - f * 100) < Math.abs(G.xs[b] - f * 100)) b = k; }); return Math.min(b, G.moves.length); };
const nearDot = (el, e) => +[...el.querySelectorAll("u")].map(u => { const b = u.getBoundingClientRect(); return [Math.hypot(b.left + b.width / 2 - e.clientX, b.top + b.height / 2 - e.clientY), u.dataset.i]; }).sort((a, b) => a[0] - b[0])[0][1];
function scrubTo(e, dot) {
  const i = dot ? nearDot(scrub.el, e) : stepAt((e.clientX - scrub.r.left) / scrub.r.width);
  if (i === G.i && scrub.moved) return;
  G.i = i; scrub.moved = true; drawGame({ quick: true });
}
document.addEventListener("pointerdown", e => { const el = e.target.closest?.(".scrub"); if (!el || !G || e.button) return; halt(); G.line = null; scrub = { el, r: el.getBoundingClientRect(), from: G.i }; try { el.setPointerCapture(e.pointerId); } catch {} el.classList.add("held"); scrub.x = e.clientX; scrubTo(e, e.target.closest("u")); });
document.addEventListener("pointermove", e => { if (scrub && (scrub.drag ||= Math.abs(e.clientX - scrub.x) > 3)) scrubTo(e); });
/** 總結頁的圖：點哪裡就從哪一步開始看 */
document.addEventListener("click", e => { const el = e.target.closest?.(".mini-graph"); if (!el || !G?.sum) return; const b = el.getBoundingClientRect(); const dot = e.target.closest("u"); const i = dot ? nearDot(el, e) : stepAt((e.clientX - b.left) / b.width); enter(i); seek(i); });
for (const k of ["pointerup", "pointercancel"]) document.addEventListener(k, () => { if (!scrub) return; scrub.el.classList.remove("held"); const f = scrub.from; scrub = null; if (G && page === "games") { if (f !== G.i) moveSound(G.moves[G.i - 1]); drawGame(); } });
/* ---------- 橫的棋譜條 ----------
   目前這一步永遠在正中間；用手滑動時，滑到中間的那一步就是目前這一步，棋盤跟著走 */
let spin = null, lastQuick = 0;
const calm = matchMedia("(prefers-reduced-motion:reduce)");
function middle(box, on, smooth) {
  const x = on.offsetLeft - box.clientWidth / 2 + on.offsetWidth / 2; if (Math.abs(x - box.scrollLeft) < 2) return;
  box.scrollTo({ left: x, behavior: smooth && !calm.matches && Math.abs(x - box.scrollLeft) < box.clientWidth ? "smooth" : "instant" });
}
const barOf = t => { const el = t.closest?.(".strip .line"); return el && el.querySelector("button") && getComputedStyle(el).display === "flex" ? el : null; };
/** 換到中間那一步：先標出來，棋盤等這一格畫面再畫，來不及就只畫最新的 */
function spinTo(b) {
  const j = +b.dataset.i, a = b.dataset.act, s = spin; s.moved = true;
  for (const x of s.el.querySelectorAll(".on")) x.classList.remove("on"); b.classList.add("on");
  if (performance.now() - (s.snd || 0) > 90) { s.snd = performance.now(); moveSound(a === "seek" ? G.moves[j - 1] : a === "lseek" ? G.line.moves[j - 1] : replay(drill.p.fen, drill.view.lines[drill.view.tab].moves)[j - 1]); }
  if (a === "ply") { drill.view.walk = true; drill.view.i = j; } else if (a === "seek") { G.line = null; G.i = j; } else G.line.j = j;
  s.draw ||= requestAnimationFrame(() => { s.draw = 0; if (!spin) return; if (page === "drill" && drill?.view) showLine(false); else if (page === "games" && G && !G.sum) drawGame({ quick: true }); });
}
/** 正中間的那一步。位置只在開始滑或棋譜重畫後量一次 */
function spinPick() {
  const s = spin, e = s.el; if (!s.mids?.[0]?.[0].isConnected || s.w !== e.scrollWidth) { s.w = e.scrollWidth; const r = e.getBoundingClientRect(), x0 = r.left - e.scrollLeft; s.mids = [...e.querySelectorAll("button")].map(x => { const q = x.getBoundingClientRect(); return [x, q.left - x0 + q.width / 2]; }); }
  const c = e.scrollLeft + e.clientWidth / 2; let b = null, d = 1e9;
  for (const [x, m] of s.mids) { const n = Math.abs(m - c); if (n < d) { d = n; b = x; } }
  if (b && !b.classList.contains("on")) spinTo(b);
}
/** 手放開而且真的停下來了（畫面卡住不算）：補上完整的說明，並把這一步擺正 */
function spinEnd() {
  const s = spin, x = s.el.isConnected ? s.el.scrollLeft : null;
  if (x != null) requestAnimationFrame(() => requestAnimationFrame(() => {
    if (spin !== s || s.hold) return; if (s.el.isConnected && Math.abs(s.el.scrollLeft - x) > .5) return spinWait();
    if (s.moved && s.el.isConnected) spinPick(); spin = null; cancelAnimationFrame(s.draw); if (!s.moved) return;
    if (page === "games" && G && !G.sum) drawGame({ slide: true }); else if (page === "drill" && drill?.view) { showLine(false); panel(); }
  })); else spin = null;
}
const spinWait = () => { clearTimeout(spin.t); if (!spin.hold) spin.t = setTimeout(spinEnd, 140); };
for (const k of ["touchstart", "pointerdown", "wheel"]) document.addEventListener(k, e => {
  const el = barOf(e.target); if (!el) return; if (spin) clearTimeout(spin.t);
  if (page === "games") halt(); spin = { el, moved: spin?.el === el && spin.moved, hold: k !== "wheel" }; if (k === "wheel") spinWait();
}, { passive: true });
for (const k of ["touchend", "touchcancel", "pointerup"]) document.addEventListener(k, () => { if (spin) { spin.hold = false; spinWait(); } });
document.addEventListener("scroll", e => {
  if (!spin || e.target !== spin.el || !spin.el.isConnected) return;
  spinPick();
  spinWait();
}, true);
/** 點一下是直接選，不是滑動 */
document.addEventListener("click", () => { if (spin) { clearTimeout(spin.t); cancelAnimationFrame(spin.draw); spin = null; } }, true);
/** 轉方向、字型載入後寬度會變，重新擺到中間 */
addEventListener("resize", () => requestAnimationFrame(() => { if (page === "drill") fitTips(); for (const e of document.querySelectorAll(".scrub>div,.mini-graph")) if (G && !scrub) { const h = graph(e); if (e._h !== h) { e.innerHTML = h; e._h = h; } } const el = document.querySelector(".strip .line"), on = el?.querySelector(".on"); if (on && !spin && barOf(on)) middle(el, on); }));
const seek = (i, still) => { halt(); const p = G.line ? -1 : G.i; G.line = null; G.i = Math.max(0, Math.min(G.moves.length, i)); if (p !== G.i) moveSound(G.moves[G.i - 1]); drawGame({ slide: !still && p === G.i - 1 }); };

/* ---------- 跟引擎下 ---------- */
let P = null;
/** 停在自己的失誤上時，從走錯之前開始，才能重下一次 */
const playFrom = () => G.line ? G.line.moves[G.line.j - 1].after : G.g.mistakes.some(z => z.ply === G.i - 1) ? G.moves[G.i - 1].before : G.moves[G.i - 1]?.after || G.g.start;
const wonBack = () => local.get("cwa3:won", {});
function startPlay(fen, me, back, goal = false) { P = { goal, start: fen, me, back, moves: [], wp: null, msg: "", busy: false, id: Math.random() }; go("play", true); evalPlay(); }
const playFen = () => P.moves.at(-1)?.after || P.start;
function drawPlay(from) {
  if (!P || !$("#board")) return;
  session("play", { goal: P.goal, start: P.start, me: P.me, back: P.back, moves: P.moves.map(uci) });
  const c = new Chess(playFen()), over = c.isGameOver(), mine = c.turn() === P.me, last = P.moves.at(-1);
  if (!board) board = new Board($("#board"), { orient: P.me, onMove: playMove });
  board.set(c.fen(), { movable: mine && !over, marks: last ? [last.from, last.to] : [], from });
  $("#panel").innerHTML = `<div class="head"><h2>${P.goal ? "把它贏下來" : "從這裡跟引擎下"}</h2><button class="plain" data-act="endplay">結束</button></div>
    <div class="info" data-k="play"><div class="turn">${over ? (c.isCheckmate() ? (mine ? "被將死了" : "你贏了") : c.isStalemate() ? "逼和，優勢沒了" : "和棋") : mine || !P.slow ? "輪到你走" : "引擎思考中…"}</div>
    ${P.wp == null ? "" : `<p class="mute" style="margin:0">你的勝率 ${odds(P.wp)}</p><div class="evalbar"><div style="width:${steep(P.wp) * 100}%"></div></div>`}
    <p>${esc(P.msg || (P.goal && !P.moves.length ? "你原本佔優勢。這次一路下到將死對手，走錯可以悔棋。" : ""))}</p></div>
    <div class="strip"><div class="line" aria-label="走過的棋">${P.moves.map(m => `<span>${esc(m.san)}</span>`).join("")}</div></div>
    <div class="row bar-main">${over && c.isCheckmate() && !mine ? "" : `<button data-act="undo"${P.moves.some(m => m.color === P.me) ? "" : " disabled"}>悔棋</button>`}<button data-act="restart"${P.moves.length ? "" : " disabled"}>重新開始</button>${over ? `<button class="primary" data-act="endplay">完成</button>` : ""}</div>`;
  const line = $("#panel .line"); if (line) line.scrollLeft = 1e5; syncBar();
}
async function evalPlay() {
  const s = P, fen = playFen(), c = new Chess(fen), t0 = Date.now(), run = s.run = (s.run || 0) + 1;
  s.busy = true; s.slow = false; drawPlay();
  setTimeout(() => { if (P === s && s.busy && s.run === run && page === "play") { s.slow = true; drawPlay(); } }, 1200);
  try {
    const r = await ask(fen, 12);
    if (c.turn() !== s.me) await new Promise(k => setTimeout(k, 500 - (Date.now() - t0)));  // 引擎回太快時，兩步的聲音會疊在一起
    if (s.run !== run) return;  // 等引擎時按了悔棋或重新開始
    if (P !== s || page !== "play") { s.busy = false; return; }
    s.wp = c.turn() === s.me ? winp(r) : 1 - winp(r);
    if (c.turn() !== s.me && !c.isGameOver()) { const m = replay(fen, r.pv.slice(0, 1))[0]; s.moves.push(m); s.busy = false; moveFeel(m); overSound(s, m); return drawPlay(uci(m)); }
  } catch { if (s.run !== run) return; s.msg = "引擎沒有回應，結束後再試一次。"; }
  s.busy = false; if (P === s) drawPlay();
}
/** 下完一盤：贏棋和沒贏是不同的聲音 */
function overSound(s, m) { const c = new Chess(m.after); if (c.isGameOver()) beep(c.isCheckmate() && c.turn() !== s.me ? "win" : "end", .3); }
async function playMove(m, dropped) {
  if (P.goal && new Chess(m.after).isCheckmate()) { const w = wonBack(); w[P.start] = day(); local.set("cwa3:won", w); }
  const s = P, before = s.wp; s.moves.push(m); s.msg = ""; moveFeel(m); overSound(s, m); s.busy = true; drawPlay(dropped ? undefined : uci(m));
  await evalPlay();
  if (P === s && s.moves.includes(m) && before != null && s.wp != null && before - s.wp > .15) { s.msg = `${m.san} 讓勝率從 ${odds(before)} 掉到 ${odds(s.wp)}，可以悔棋重想。`; drawPlay(); }
}

/* ---------- 安裝成 App ---------- */
let installEvent = null;
const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), mobile = ios || /Android/.test(navigator.userAgent);
// iOS 安裝版的 100vh 會多算狀態列，底部按鈕會被切掉，所以改用量到的高度
function fitHeight() {
  if (!installed()) return;
  let h = Math.min(innerHeight, document.documentElement.clientHeight || innerHeight);
  if (ios && innerHeight > innerWidth && h >= screen.height) { // 狀態列不透明時，頁面不可能和螢幕一樣高
    const t = document.createElement("i"); t.style.cssText = "position:fixed;visibility:hidden;height:env(safe-area-inset-top,0px)"; document.body.append(t);
    if (!t.offsetHeight) h = screen.height - (screen.height >= 812 ? 62 : 20);
    t.remove();
  }
  document.documentElement.style.setProperty("--h", h + "px");
  document.documentElement.style.setProperty("--cut", Math.max(0, document.documentElement.clientHeight - h) + "px");
}
fitHeight();
for (const e of ["resize", "orientationchange", "pageshow"]) addEventListener(e, () => { fitHeight(); setTimeout(fitHeight, 300); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) { fitHeight(); setTimeout(fitHeight, 300); } });
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvent = e; if (page === "today" || page === "settings") render(); });
addEventListener("appinstalled", () => { installEvent = null; render(); });
function installCard(always) {
  if (installed() || (!always && (!mobile || local.get("cwa3:noinstall", "")))) return "";
  const how = /Line\/|FBAN|FBAV|Instagram/.test(navigator.userAgent) ? `<p>先點右上角選單，選「用瀏覽器開啟」，再從瀏覽器安裝。</p>`
    : installEvent ? `<button class="primary" data-act="install">安裝</button>`
    : ios ? `<ol><li>點瀏覽器的分享按鈕 <svg class="share" viewBox="0 0 24 24"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg></li><li>往下找「加入主畫面」</li><li>按「加入」</li></ol>`
    : `<p>打開瀏覽器選單，選「安裝應用程式」或「加到主畫面」。</p>`;
  return `<div class="card"><h2>${mobile ? "裝到主畫面，像 App 一樣用" : "安裝成應用程式"}</h2><p class="mute">全螢幕、沒有網址列，沒網路也能練。</p>${how}${ios && games.length ? `<p class="mute">iPhone 的 App 和 Safari 資料是分開的。想保留進度，先到設定匯出備份，再到 App 裡匯入。</p>` : ""}${always ? "" : `<div class="row"><button class="plain" data-act="no-install">先不要</button></div>`}</div>`;
}

/* ---------- 雲端同步 ---------- */
const lichessMethod = () => `<div class="method"><div><b>Lichess</b><p class="mute">${accounts.lichess ? `已連結 ${esc(accounts.lichess)}` : "登入後自動填上名稱，不會保留權限。"}</p></div><button data-act="login"${job ? " disabled" : ""}>${accounts.lichess ? "重新登入" : "連接"}</button></div>`;
/** 沒連上時多久後再試。第一次先不說，常常只是電腦剛醒來、網路還沒接上 */
const CLOUD_RETRY = [3e3, 15e3, 60e3, 3e5, 9e5]; let cloudFails = 0;
let cloudBusy = false, cloudAgain = false, cloudTimer = 0, cloudNote = "", applying = false;
const CLOUD_KEYS = /^(cwa:progress:|cwa3:(accounts|opts|extra:|seen|prate|scan|day|won|trained|look))/;
local.changed = k => { if (!applying && CLOUD_KEYS.test(k)) cloudSoon(); };
function cloudSoon(ms = 4000) { if (!cloudOn || !cloud.token) return; clearTimeout(cloudTimer); cloudTimer = setTimeout(cloudSync, ms); }
// 兩台裝置代號不同時，以比較早建立的那份為準
const profileSince = () => { let t = local.get("cwa3:since", 0); if (!t) { t = Date.now(); local.set("cwa3:since", t); } return t; };
const cloudState = () => ({
  v: 1, user, since: user ? profileSince() : 0, accounts, accountsAt: local.get("cwa3:accountsAt", {}), opts: { ...opts }, optsAt: local.get("cwa3:optsAt", 0),
  prate: local.get("cwa3:prate", null), prateAt: local.get("cwa3:prateAt", 0), cards: progress().cards, log: progress().log, extra: extras(), won: wonBack(), seen: local.get("cwa3:seen", []), day: local.get("cwa3:day", {}), scan: local.get("cwa3:scan", []), trained: local.get("cwa3:trained", {}), look: local.get("cwa3:look", null),
});
async function cloudApply(st) {
  applying = true;
  const from = user, before = JSON.stringify(accounts);
  try {
    user = st.user || user; accounts = st.accounts; Object.assign(opts, st.opts);
    for (const [k, v] of [["cwa:user", user], ["cwa3:since", st.since], ["cwa3:accounts", accounts], ["cwa3:accountsAt", st.accountsAt], ["cwa3:opts", opts], ["cwa3:optsAt", st.optsAt], ["cwa3:prate", st.prate], ["cwa3:prateAt", st.prateAt], ["cwa3:won", st.won], ["cwa3:seen", st.seen], ["cwa3:day", st.day], ["cwa3:scan", st.scan], ["cwa3:trained", st.trained || {}], ["cwa3:look", st.look || null], [xkey(), st.extra], [pkey(), { cards: st.cards, log: st.log }]]) local.set(k, v);
  } finally { applying = false; }
  // 這台原本用別的代號存對局：搬到共同的代號底下
  if (from && from.toLowerCase() !== user.toLowerCase()) for (const g of allGames) await saveGame(user, { ...g, src: g.src || "chess", acct: g.acct || from });
  if (from !== user || before !== JSON.stringify(accounts)) await load(user);
  if (page !== "drill") { queue = null; drill = null; }
}
async function cloudSync() {
  if (!cloudOn || !cloud.token) return;
  if (cloudBusy) { cloudAgain = true; return; }
  cloudBusy = true; clearTimeout(cloudTimer); cloudStatus();
  let added = 0;
  try {
    await syncOnce({
      state: cloudState, apply: cloudApply,
      games: async () => allGames.map(g => ({ ...g, src: g.src || "chess", acct: g.acct || user })),
      addGames: async list => { const have = new Map(allGames.map(g => [g.id, g.depth || 0])); for (const g of list) if (validGame(g) && !(have.get(g.id) >= (g.depth || 0))) { await saveGame(user, g); allGames = allGames.filter(x => x.id !== g.id); allGames.push(g); added++; } },
    });
    if (added) {
      games = allGames.filter(visible); sortGames(); stored = allGames.length;
      if (page !== "drill") { queue = null; drill = null; }
    }
    cloudNote = ""; cloudFails = 0;
  } catch (err) {
    if (err.again) { cloudNote = cloudFails ? err.message + "，會自動再試" : ""; cloudSoon(CLOUD_RETRY[Math.min(cloudFails++, CLOUD_RETRY.length - 1)]); } else cloudNote = err.message;
  }
  cloudBusy = false; cloudStatus();
  if (!drill && !S && !P && !G && page !== "scan" || page === "today") render();
  if (cloudAgain) { cloudAgain = false; cloudSoon(300); }
}
const cloudText = () => cloudBusy ? "同步中…" : cloudNote || (cloud.at ? `已同步，${ago(cloud.at)}` : "還沒同步");
const ago = t => { const m = Math.floor((Date.now() - t) / 60e3); return m < 1 ? "剛剛" : m < 60 ? `${m} 分鐘前` : m < 1440 ? `${Math.floor(m / 60)} 小時前` : `${Math.floor(m / 1440)} 天前`; };
function cloudStatus() { document.querySelectorAll(".cloud-text").forEach(e => { e.textContent = cloudText(); e.classList.toggle("err", !!cloudNote && !cloudBusy); }); }
function cloudMethods() {
  const row = (k, name) => { const a = cloud.accounts.find(x => x.provider === k); return `<div class="method"><div><b>${name}</b><p class="mute">${a && cloud.token ? esc(a.name) : cloud.token ? "連接後，用哪一個登入都是同一份進度。" : "登入後，手機和電腦會自動同步。"}</p></div>${a && cloud.token ? `<span class="ok">已連接</span>` : `<button data-act="cloud-login" data-with="${k}">${cloud.token ? "連接" : "登入"}</button>`}</div>`; };
  return row("google", "Google") + row("lichess", "Lichess") + (cloud.token ? `<div class="method"><div><b>雲端同步</b><p class="mute cloud-text">${esc(cloudText())}</p></div><button data-act="cloud-sync">立即同步</button></div>
    <div class="row"><button class="plain" data-act="cloud-logout">登出這台裝置</button><button class="plain" data-act="cloud-erase">刪除雲端資料</button></div>` : cloudNote ? `<p class="mute err">${esc(cloudNote)}</p>` : "");
}

/* ---------- 設定 ---------- */
function settings() {
  const o = (k, list) => list.map(([v, t]) => `<option value="${v}"${v == opts[k] ? " selected" : ""}>${t}</option>`).join("");
  const removed = Object.values(progress().cards).filter(c => c.off).length;
  return `<div class="page"><h1>設定</h1>
    <div class="card"><h2>連結的帳號</h2>
      <form data-form="accounts" class="stack"><label>Lichess 名稱<input name="lichess" value="${esc(accounts.lichess)}" placeholder="例如 drnykterstein" autocomplete="off" autocapitalize="off" spellcheck="false"></label><label>Chess.com 名稱<input name="chess" value="${esc(accounts.chess)}" placeholder="例如 hikaru" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <p class="mute">可以只填一個。清空再儲存，就會中斷那個帳號。只讀公開對局。</p>
        <button class="primary"${job ? " disabled" : ""}>儲存並同步</button><p class="mute sync-text${noteBad ? " err" : ""}" role="status">${esc(note)}</p></form>
      <h2 style="margin-top:28px">登入方式</h2>
      ${cloudOn ? cloudMethods() : lichessMethod()}
      <p class="mute" style="margin:10px 0 0">Chess.com 沒有開放給個人網站的登入，填名稱就可以。</p></div>
    <div class="card"><h2>同步偏好</h2>
      <p class="mute">打開網站、切回這個分頁，或按「抓新對局」「同步對局」時，會抓新的對局。下面決定抓哪些。</p>
      <div class="fields"><label>每個帳號抓最近<select data-change="count">${o("count", [10, 30, 50, 100, 200].map(n => [n, n + " 盤"]))}</select></label>
      <label>精細度<select data-change="depth">${o("depth", [[10, "快"], [12, "標準"], [14, "仔細，較慢"]])}</select></label>
      <label>時制<select data-change="tclass">${o("tclass", [["", "全部，子彈除外"], ["rapid", "快棋"], ["blitz", "超快棋"], ["bullet", "子彈"], ["daily", "通訊"]])}</select></label></div>
      <label><input type="checkbox" data-change="rated"${opts.rated ? " checked" : ""}>只抓計分對局</label>
      <div class="row"><button class="primary" data-act="sync"${job || !sources().length ? " disabled" : ""}>立即同步</button><button data-act="stop"${job ? "" : " disabled"}>停止</button></div>${syncLine()}
      <details><summary>改用 PGN 檔的內容</summary><form data-form="pgn"><label>你在棋譜裡的名稱<input name="user" value="${esc(accounts.chess || accounts.lichess)}" autocomplete="off" autocapitalize="off" spellcheck="false" required></label><label style="margin-top:10px">棋譜<textarea name="pgn" rows="5" required></textarea></label><div class="row"><button${job ? " disabled" : ""}>分析棋譜</button></div></form></details></div>
    <div class="card"><h2>練習</h2><div class="fields"><label>每天新題加複習<select data-change="daily">${o("daily", [5, 10, 15, 20, 30, 50].map(n => [n, n + " 題"]))}</select></label></div><label><input type="checkbox" data-change="sound"${opts.sound ? " checked" : ""}>音效：走棋、吃子、將軍、答對答錯</label>${hasSilent ? `<label style="margin-top:10px"><input type="checkbox" data-change="loud"${opts.loud === false ? "" : " checked"}>靜音模式也播放音效（會暫停正在播的音樂）</label>` : ""}${canFeel ? `<label style="margin-top:10px"><input type="checkbox" data-change="haptic"${opts.haptic ? " checked" : ""}>${viaSwitch ? "走棋和按按鈕時輕震一下" : "走棋時震動"}</label>` : ""}<p class="mute" style="margin:12px 0 0">複習間隔會自動調整：答得又快又對就拉長，看過提示或想很久就縮短，答錯隔天再考。</p>${removed ? `<div class="row"><button data-act="unoff">恢復不再考的 ${removed} 題</button></div>` : ""}</div>
    ${installCard(true)}
    <div class="card"><h2>備份</h2><p>${cloudOn && cloud.token ? "進度會自動存到雲端。想自己留一份時再匯出。" : "資料只存在這個瀏覽器。換手機或電腦時，匯出後到另一台匯入。"}</p><div class="row"><button data-act="export"${games.length ? "" : " disabled"}>匯出備份</button><button data-act="import">匯入備份</button></div><p class="err" id="import-note" role="status"></p></div>
    <p class="mute">${NOT_AFFILIATED}<a href="#privacy">隱私權說明</a></p>
    <p class="mute"><a href="https://github.com/ethanh-dev/Rechess/blob/main/LICENSE" target="_blank" rel="noopener">© 2026 Ethan，保留所有權利</a>。下列開源元件依各自授權。</p>
    <p class="mute">引擎：<a href="licenses/GPL-3.0.txt">Stockfish.js，GPL-3.0</a>，<a href="https://github.com/nmrugg/stockfish.js">原始碼</a>。弱點特訓的題目：<a href="https://lichess.org/training">lichess</a> 公開題庫，CC0。棋規：<a href="licenses/chess.js-BSD-2-Clause.txt">chess.js</a>，BSD-2-Clause。棋子：cburnett，Colin M.L. Burnett，GPLv2+，已改色。開局名稱：<a href="https://github.com/lichess-org/chess-openings">lichess chess-openings</a>，CC0。標題字型：<a href="fonts/OFL.txt">霞鶩文楷 TC</a>，SIL OFL 1.1。</p></div>`;
}

/* ---------- 隱私權說明 ---------- */
const NOT_AFFILIATED = "這是個人做的網站，跟 chess.com、lichess 沒有隸屬或合作關係。";
const privacy = () => `<div class="page"><h1>你的資料</h1>
    <p class="mute">隱私權說明，2026-12-25 更新</p>
    <div class="card"><h2>存在這台裝置</h2><p>不登入也能用全部的練習。這時候下面這些只存在你的瀏覽器裡：</p>
      <ul><li>你填的 chess.com、lichess 名稱</li><li>抓下來的公開對局和分析結果，包含對手的名稱和等級分</li><li>練習進度和設定</li></ul>
      <p>棋局分析也在你的裝置上執行，不會傳出去。</p></div>
    ${cloudOn ? `<div class="card"><h2>登入後，雲端會存什麼</h2><p>登入是選用的，只為了讓手機和電腦的進度同步。登入後，雲端會多存：</p>
      <ul><li>Google 的 Email 和帳號代碼，或 lichess 的名稱和代碼，用來認出是你</li><li>上面列的帳號名稱、對局分析、練習進度和設定</li><li>登入憑證，超過 180 天沒使用就失效</li></ul>
      <p>這裡看不到你的密碼，也不能替你下棋或發訊息。資料存在 Cloudflare，網站管理者技術上看得到，但只用來提供同步，不會賣給別人。</p></div>` : ""}
    <div class="card"><h2>怎麼刪除</h2><ul>
      ${cloudOn ? `<li><b>雲端</b>：登入後，到<a href="#settings">設定</a>按「刪除雲端資料」，再按一次確認，會立刻刪掉你的帳號和所有同步資料。Cloudflare 的自動備份可能會再留一小段時間才清掉。</li>` : ""}
      <li><b>這台裝置</b>：在瀏覽器的設定裡，清除這個網站的資料。${cloudOn ? "刪除雲端資料時，裝置上的進度不會跟著刪。" : ""}</li>
      <li>先到<a href="#settings">設定</a>按「匯出備份」，可以自己留一份。</li></ul></div>
    <div class="card"><h2>會連到哪些網站</h2><ul>
      <li><b>chess.com、lichess</b>：用你填的名稱抓公開對局，弱點特訓的題目也來自 lichess。</li>
      ${cloudOn ? `<li><b>Google、lichess</b>：只有你按登入時才會連。</li>` : ""}
      <li><b>GitHub${cloudOn ? "、Cloudflare" : ""}</b>：放網站${cloudOn ? "和同步資料" : ""}的地方，會像一般網站一樣記錄 IP 位址等連線資料。</li></ul>
      <p>沒有廣告，也沒有追蹤或流量統計工具。</p></div>
    <div class="card"><h2>關於這個網站</h2><p>${NOT_AFFILIATED}名稱和商標屬於各自的擁有者。</p>
      <p>有問題或想刪除資料，可以在 <a href="https://github.com/ethanh-dev/Rechess/issues" target="_blank" rel="noopener">GitHub</a> 留言。那裡是公開的，不要寫 Email 或其他私人資料。</p></div></div>`;

/* ---------- 路由與事件 ---------- */
const PAGES = { today, scan: scanPage, drill: drillPage, report, games: gamesPage, settings, privacy, play: () => P ? boardPage : today() };
/** 手機上做題、覆盤、對弈時是全螢幕：收起底部選單，改用頂欄返回 */
function syncBar() {
  const on = !!$("#board"), h = $("#panel .head h2"), r = $("#panel .head .mute");
  document.body.classList.toggle("focus", on); $("#bar").hidden = !on;
  if (on) { $("#bar b").textContent = h?.textContent || ""; $("#bar span").textContent = r?.textContent || ""; const x = $(".rev #panel .extra"); $("#bar .dots").hidden = !x || G?.sum && x.getClientRects().length > 0 && x.getBoundingClientRect().height > 20; }
}
let lastPage = "";
function render() {
  board = null; main.innerHTML = PAGES[page]();
  if (lastPage !== page) { main.classList.remove("enter"); void main.offsetWidth; main.classList.add("enter"); lastPage = page; }
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("on", a.hash === "#" + (page === "play" ? P?.back : page === "scan" ? "today" : page === "privacy" ? "settings" : page)));
  if (page === "today") drawPeek();
  if (page === "drill" && drill) drawDrill();
  if (page === "games" && G) drawGame();
  if (page === "play" && P) drawPlay();
  if (page === "scan" && S) drawScan();
  syncBar(); badge();
}
/** 已安裝時，圖示上顯示今天還有幾題要複習 */
function badge() {
  if (!installed() || !navigator.setAppBadge || !games.length) return;
  const s = progress(), n = puzzles().filter(p => s.cards[p.fen]?.due <= day()).length;
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}
/** 在站內走了幾層。有上一層就真的返回，剛打開的頁面才改去指定的地方 */
const depth = () => history.state?.n || 0, goBack = p => depth() ? history.back() : go(p, true);
let drillFrom = "";
function go(p, keep) {
  if (p === "games" && !keep) G = null;
  if (p === "drill" && page !== "drill") drillFrom = page === "report" || page === "games" && G ? page : "";
  if (location.hash.split("/")[0] !== "#" + p || !keep && p === "games" && location.hash !== "#games") { history.pushState({ n: depth() + 1 }, "", "#" + p); }
  else if (!keep && history.state?.game) history.replaceState({ n: depth() }, "");
  page = p; render(); scrollTo(0, 0); updateNow();
}
const route = () => {
  document.querySelectorAll("dialog[open]").forEach(d => d.close());  // 按返回時，彈窗不能留在別的畫面上
  const [p, id, ply] = location.hash.slice(1).split("/"); if (p === "play" && !P) P = savedPlay(); page = PAGES[p] && (p !== "play" || P) ? p : "today";
  if (page === "games") { let key = ""; try { key = decodeURIComponent(id || ""); } catch {} if (!key) G = null; else if (G?.g.id !== key) { G = makeGame(key, ply === undefined ? undefined : +ply); if (G) { G.fromSum = true; addClock(G.g); } } else { halt(); G.line = null; G.sum = ply === undefined; if (G.sum) G.only = null; else G.i = Math.max(0, Math.min(G.moves.length, +ply || 0)); } }
  if (page === "drill" && !queue && !filter) { const f = session("filter"); if (f) { filter = f; queue = plan(); total = queue.length; } }
  render(); scrollTo(0, 0); if (page === "play" && P && P.wp == null) evalPlay(); };
addEventListener("popstate", route);
/** 重新整理後接得回來的東西：跟引擎下的棋、選好的練習範圍 */
function session(k, v) { try { if (v === undefined) return JSON.parse(sessionStorage.getItem("cwa3:" + k)); sessionStorage.setItem("cwa3:" + k, JSON.stringify(v)); } catch { return null; } }
function savedPlay() { const s = session("play"); if (!s) return null; try { return { goal: s.goal, start: s.start, me: s.me, back: s.back, moves: replay(s.start, s.moves), wp: null, msg: "", busy: false, id: Math.random() }; } catch { return null; } }

/** 打開彈窗：從最上面開始看，不要被關閉按鈕的焦點捲到底 */
function pop(d) { d.showModal(); const h = d.querySelector("h2"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } d.scrollTop = 0; }
/** 給讀屏軟體聽的 */
const live = document.createElement("p"); live.className = "sr"; live.setAttribute("aria-live", "polite"); document.body.append(live);
const tell = t => { if (live.textContent !== t) live.textContent = t; };

const act = {
  drill: () => { if (drill?.phase === "done") drill = null; if (filter || setName) startDrill(); else go("drill"); },
  again: () => startDrill(filter, 10),
  filter: b => startDrill(b.dataset.f),
  "news-skip": () => { const n = news(), l = look(); if (n) { for (const x of n.batch) l.past[x.id] = stampOf(x); local.set("cwa3:look", lookTrim(l, games)); } render(); },
  sync: () => sync(), stop: () => { if (job) { job.stopped = true; job.engines.forEach(e => e.stop()); } },
  open: b => openGame(b.dataset.id, b.dataset.ply ? +b.dataset.ply : undefined),
  scan: () => S && S.i > 0 && S.i < S.list.length ? (S.t0 = Date.now(), go("scan")) : startScan(), "scan-check": checkScan, "scan-next": nextScan, fresh: startFresh, leaks: startLeaks,
  convert: b => { const g = games.find(x => x.id === b.dataset.id), m = g.mistakes.find(x => x.ply === +b.dataset.ply); startPlay(m.fen, g.me, "report", true); },
  "bar-back": () => page === "play" ? act.endplay() : page === "games" ? act.back() : page === "drill" && drillFrom ? goBack("today") : go("today"),
  install: async () => { const e = installEvent; installEvent = null; await e.prompt(); render(); },
  "no-install": () => { local.set("cwa3:noinstall", day()); render(); },
  more: () => {
    const x = $("#panel .extra"); if (!x) return;
    const d = document.createElement("dialog"); d.className = "sheet"; d.innerHTML = `${x.innerHTML}<button class="plain" data-close>關閉</button>`;
    d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-close], [data-act], a")) d.close(); });
    d.addEventListener("close", () => setTimeout(() => d.remove())); document.body.append(d); pop(d);
  },
  hint: () => { if (drill.phase !== "ask") return; drill.hint = Math.min(2, drill.hint + 1); drill.helped = true; if (drill.hint > 1) drill.seen = true; drawDrill(); },
  retry: () => { Object.assign(drill, { phase: "ask", bad: null, after: null }); drawDrill(); },
  give: () => { if (drill.phase !== "judging") finish(false); },
  nextq: nextQ,
  unoff: () => { const s = progress(); for (const c of Object.values(s.cards)) if (c.off) { c.off = false; c.due = day(); c.u = Date.now(); } local.set(pkey(), s); queue = null; render(); },
  off: () => { const s = progress(), f = drill.p.fen; s.cards[f] = { ...(s.cards[f] || { box: 0 }), off: true, u: Date.now() }; local.set(pkey(), s); queue = queue.filter(p => p.fen !== f); nextQ(); const n = $("#panel .info"); if (n && drill?.phase === "ask") n.insertAdjacentHTML("beforeend", `<p class="mute">上一題不會再考。想拿回來，到設定的「練習」恢復。</p>`); },
  tab: b => stepLine(0, +b.dataset.i), ply: b => stepLine(+b.dataset.i),
  prev: () => page === "games" ? G.line ? seekLine(G.line.j - 1) : G.sum ? 0 : seek(G.i - 1) : stepLine(drill.view.i - 1),
  next: () => page === "games" ? G.line ? seekLine(G.line.j + 1) : G.sum ? 0 : seek(G.i + 1) : stepLine(drill.view.i + 1),
  seek: b => seek(+b.dataset.i), back: () => { halt(); if (G?.fromSum && !G.sum) { if (history.state?.rev) return history.back(); G.sum = true; G.line = G.only = null; return drawGame(); } G && depth() ? history.back() : go("games"); },
  jump: toKey, first: () => seek(0), last: () => seek(G.moves.length),
  play: () => { if (halt()) return drawGame(); runTo(G.moves.length, 900, true); },
  only: b => { const { k, c } = b.dataset, list = G.moves.flatMap((m, j) => m.color === c && kindAt(j + 1) === k ? [j + 1] : []); if (!list.length) return; enter(list[0] - 1); G.only = { k, c, list }; seek(list[0]); },
  review: () => { enter(0); drawGame(); toKey(); },
  line: b => openLine(b.dataset.k), lseek: b => seekLine(+b.dataset.i), unline: () => { G.line = null; drawGame(); },
  kinds: () => {
    const d = document.createElement("dialog"); d.className = "sheet legend"; d.innerHTML = `<h2>評價的意思</h2><dl>${Object.entries(KIND).map(([k, v]) => `<dt>${badgeIcon(k)}${v[0]}</dt><dd>${v[2]}</dd>`).join("")}</dl><h2>箭頭的顏色</h2><dl><dt><i style="background:${RED}"></i>紅色</dt><dd>這步棋會被對方怎麼懲罰。</dd><dt><i style="background:${ORANGE}"></i>橘色</dt><dd>這步的用意，或同一格的其他攻擊和保護。</dd><dt><i style="background:${LIME}"></i>綠色</dt><dd>比較好的走法。</dd></dl><h2>棋步怎麼讀</h2><p>K 王、Q 后、R 車、B 象、N 馬，沒寫字母的是兵。x 是吃子，+ 是將軍，# 是將死，O-O 是往王翼易位，O-O-O 是往后翼易位。例如 Nxe5 就是馬吃掉 e5 的子。</p><h2>分數和勝率</h2><p>右上角的分數，正的是白方好，負的是黑方好，1 分大約是一個兵，M 是有強制的將死。勝率看的是你這一方。精準度越接近 100，代表越接近引擎的走法。</p><button class="plain" data-close>關閉</button>`;
    d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
    d.addEventListener("close", () => setTimeout(() => d.remove())); document.body.append(d); pop(d);
  },
  opening: b => {
    const i = +b.dataset.i, o = opening(G.book.names[i]), at = G.moves[i - 1], x0 = G.g.start.split(" ")[1] === "w" ? 0 : 1;
    // 每一步在做什麼；最後改變名稱的那一步，就是走成這個開局的關鍵
    let named = i; while (named > 1 && G.book.names[named - 1] === G.book.names[i]) named--;
    const line = G.moves.slice(0, i).map((m, k) => `<li${k + 1 === named ? ' class="key"' : ""}><b>${(k + x0) % 2 ? `${(k + x0 - 1) / 2 + 1}…` : `${(k + x0) / 2 + 1}.`} ${esc(m.san)}</b>${plain(describe(G.moves.slice(0, i), k, true))}</li>`).join(""), d = document.createElement("dialog"); d.className = "sheet about opening";
    d.innerHTML = `<h2>${esc(o.zh)}<small>${esc(o.en)}</small></h2><div class="demo"></div>${o.notes.map(([n, t]) => `<p>${o.notes.length > 1 ? `<b>${esc(n)}</b>：` : ""}${linkTerms(plain(t))}</p>`).join("")}<ol class="steps">${line}</ol><button class="plain" data-close>關閉</button>`;
    d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
    d.addEventListener("close", () => setTimeout(() => d.remove())); document.body.append(d); new Board(d.querySelector(".demo"), { orient: G.g.me }).set(at.after, { marks: [at.from, at.to] }); pop(d);
  },
  term: b => {
    const t = TERMS[b.dataset.t], d = document.createElement("dialog"); d.className = "sheet about"; d.setAttribute("aria-label", t.name);
    d.innerHTML = `<h2>${t.name}<small>${t.en}</small></h2><p>${t.text}</p><div class="demo"></div><button class="plain" data-close>知道了</button>`;
    d.onclick = e => { if (e.target === d || e.target.closest("[data-close]")) d.close(); }; d.onclose = () => d.remove();
    document.body.append(d); new Board(d.querySelector(".demo"), { orient: "w" }).set(t.fen, { marks: t.marks, arrows: t.arrows.map(a => [a, GREEN]) }); pop(d);
  },
  playout: () => page === "games" ? startPlay(playFrom(), G.g.me, "games") : startPlay(drill.p.fen, drill.p.fen.split(" ")[1], "drill"),
  endplay: () => { const b = P.back; P = null; session("play", null); goBack(b); },
  undo: () => { while (P.moves.length && P.moves.pop().color !== P.me); P.msg = ""; evalPlay(); },
  restart: () => { P.moves = []; P.msg = ""; evalPlay(); },
  "cloud-login": b => cloudLogin(b.dataset.with).catch(err => say(err.message, true)),
  "cloud-sync": () => { cloudFails ||= 1; cloudSync(); },
  "cloud-logout": async () => { await cloudLogout(); cloudNote = ""; render(); },
  "cloud-erase": async b => {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "再按一次，刪除雲端資料"; return; }
    try { await cloudErase(); cloudNote = "雲端資料已刪除，這台裝置的進度還在。"; } catch (err) { cloudNote = err.message; } render();
  },
  login: () => startLogin().catch(() => say("這個瀏覽器無法登入 lichess，改到設定輸入名稱。", true)),
  export: async () => { const text = JSON.stringify({ app: "cwa", v: 3, user, accounts, games, progress: progress(), extra: extras(), trained: local.get("cwa3:trained", {}) }), name = `chess-backup-${user}.json`, file = new File([text], name, { type: "application/json" });
    if (mobile && navigator.canShare?.({ files: [file] })) { try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click(); },
  import: () => $("#file").click(),
};
let tapped = null;
document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  // 連點時畫面剛換，手指底下可能已經是別的按鈕。同一個位置、不同的按鈕，太快就不算
  if (b && e.detail) { const n = performance.now(), o = tapped; if (o && n - o.t < 450 && o.act !== b.dataset.act && Math.hypot(e.clientX - o.x, e.clientY - o.y) < 30) return; tapped = { t: n, act: b.dataset.act, x: e.clientX, y: e.clientY }; }
  if (b && !e.detail) { const a = b.dataset.act; setTimeout(() => { if (document.activeElement === document.body) (document.querySelector(`#panel [data-act="${a}"]:not(:disabled)`) || $("#panel .primary"))?.focus(); }, 60); }  // 用鍵盤操作時，重畫後焦點留在原處
  if (b && act[b.dataset.act]) { if (b.tagName === "A") e.preventDefault(); return act[b.dataset.act](b, e); }
  const a = e.target.closest('a[href^="#"]');
  if (a) { e.preventDefault(); const p = a.hash.slice(1); if (p === "drill" && (filter || setName) && page !== "drill") startDrill(); else go(p); }
});
document.addEventListener("submit", e => {
  e.preventDefault(); const f = e.target, kind = f.dataset.form;
  if (job) return;
  if (kind === "accounts") return connect({ chess: f.chess.value.trim(), lichess: f.lichess.value.trim() }).then(() => sync());
  const name = f.user.value.trim(); if (!name) return;
  if (kind === "pgn") return sync({ name, pgn: f.pgn.value });
  connect({ [kind]: name }).then(() => sync());
});
document.addEventListener("change", e => {
  const k = e.target.dataset.change, v = e.target.value;
  if (k === "filter") startDrill(v);
  else if (k === "scope-n") { scope.n = +v; render(); }
  else if (k === "scope-src") { scope.src = v; render(); }
  else if (k === "scope-tc") { scope.tc = v; render(); }
  else if (k === "loud") { opts.loud = e.target.checked; saveOpts(); setLoud(opts.loud); play("capture"); }
  else if (k === "sound" || k === "haptic" || k === "rated") { opts[k] = e.target.checked; saveOpts(); if (k === "sound" && opts.sound) play("capture"); if (k === "haptic") feel("capture"); }
  else if (k) { opts[k] = k === "tclass" ? v : +v; saveOpts(); if (k === "daily" && !drill) queue = null; }
});
/* 有新版就自動換上：回到分頁時檢查。正在做題或對弈時不打斷，等換頁再說 */
const MINE = new URL(import.meta.url).searchParams.get("v"); let newer = false, checked = Date.now();
async function checkUpdate() {
  if (!MINE || newer || document.hidden || Date.now() - checked < 6e4) return; checked = Date.now();
  try { const t = await (await fetch("index.html?t=" + checked, { cache: "no-store" })).text(), v = t.match(/app\.js\?v=(\d+)/)?.[1]; newer = !!v && +v > +MINE; } catch {}
  updateNow();
}
const updateNow = () => { if (newer && !job && !document.querySelector("dialog") && !["drill", "play", "scan"].includes(page) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) location.reload(); };
document.addEventListener("visibilitychange", checkUpdate); setInterval(checkUpdate, 3e5); addEventListener("popstate", updateNow);
document.addEventListener("keydown", e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
  if (page === "scan" && S?.list[S.i] && e.key === "Enter" && e.target.tagName !== "BUTTON") { e.preventDefault(); return S.shown ? nextScan() : checkScan(); }
  const done = page === "drill" && drill?.phase === "done", rev = page === "games" && G;
  if ((done || rev) && e.key === "ArrowLeft") { e.preventDefault(); act.prev(); }
  else if ((done || rev) && e.key === "ArrowRight") { e.preventDefault(); act.next(); }
  else if (rev && !G.sum && !G.line && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); act[e.key === "ArrowUp" ? "first" : "last"](); }
  else if (e.target.tagName !== "BUTTON" && page === "drill" && drill && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); if (done) nextQ(); else if (drill.phase === "wrong") act.retry(); }
  else if (e.key === "h" && page === "drill" && drill?.phase === "ask") act.hint();
});
const validGame = g => { try { return typeof g.id === "string" && /^[勝負和?]$/.test(g.result) && /^[白黑]$/.test(g.color) && Array.isArray(g.wp) && replay(g.start, g.uci).length === g.uci.length && g.mistakes.every(m => m.cats.every(c => CAT[c]) && m.line.length) && (!g.clk || Array.isArray(g.clk) && g.clk.every(Number.isFinite)); } catch { return false; } };
$("#file").onchange = async e => {
  try {
    if (job) throw new Error("先停止分析再匯入");
    let d; try { d = JSON.parse(await e.target.files[0].text()); } catch { throw new Error("檔案讀不出來，選「匯出備份」下載的那個檔案。"); }
    if (d.app !== "cwa" || typeof d.user !== "string") throw new Error("這不是刻意練棋的備份檔");
    user = d.user; local.set("cwa:user", user);
    const pick = k => typeof d.accounts?.[k] === "string" ? d.accounts[k] : ""; accounts = d.accounts ? { chess: pick("chess"), lichess: pick("lichess") } : { chess: user, lichess: accounts.lichess }; local.set("cwa3:accounts", accounts); await load(user);
    if (d.v === 3) { const have = new Set(games.map(g => g.id)); for (const g of d.games) if (validGame(g) && !have.has(g.id)) { await saveGame(user, g); if (visible(g)) games.push(g); } sortGames(); }
    const s = progress();
    for (const [f, c] of Object.entries(d.progress?.cards || {})) if (!s.cards[f] || (c.due || "") > (s.cards[f].due || "") || (c.off && !s.cards[f].off)) s.cards[f] = c;
    local.set(pkey(), s); local.set(xkey(), { ...(d.extra || {}), ...extras() });
    local.set("cwa3:trained", mergeTrained(cleanTrained(d.trained), local.get("cwa3:trained", {}))); queue = null; drill = null; say(`已匯入，共 ${games.length} 盤`); go("today");
  } catch (err) { say("沒有匯入：" + err.message, true); const n = $("#import-note"); if (n) n.textContent = "沒有匯入：" + err.message; }
  e.target.value = "";
};

addEventListener("online", () => cloudSoon(300));
let openedOn = day();
const SYNC_EVERY = 10 * 60e3, stale = () => sources().length && games.length && Date.now() - local.get("cwa3:synced", 0) > SYNC_EVERY;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { cloudSync(); return; }
  cloudSoon(300);
  if (openedOn !== day()) { openedOn = day(); if (page !== "drill" && page !== "scan") { queue = null; drill = null; fresh = null; render(); } }
  if (stale()) sync({ auto: true });
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

(async () => {
  if (user) await load(user);
  if (cloudOn) {
    let via = null, wrong = "";
    try { via = await finishCloudLogin(); } catch (err) { wrong = err.message; }
    if (via || wrong) {
      if (via) page = "today"; else page = games.length ? "settings" : "today";
      history.replaceState(null, "", "#" + page); cloudNote = wrong;
    }
    route(); say(wrong || (games.length ? `共 ${games.length} 盤` : ""), !!wrong && !games.length);
    if (via) say("正在從雲端取得進度…");
    if (via) cloudFails = 1; if (cloud.token) await cloudSync();
    const li = via === "lichess" && !accounts.lichess && cloud.accounts.find(a => a.provider === "lichess")?.name;
    if (li) await connect({ lichess: li });
    if (via) { say(cloudNote || (games.length ? `共 ${games.length} 盤` : ""), !!cloudNote); render(); }
    if (via && sources().length) sync({ auto: games.length > 0 }); else if (stale()) sync({ auto: true });
    return;
  }
  let login = null, loginError = "";
  try { login = await finishLogin(); } catch (err) { loginError = err.message; }
  if (login) await connect({ lichess: login });
  route(); say(loginError || (games.length ? `共 ${games.length} 盤` : ""), !!loginError);
  if (login) sync(); else if (!loginError && stale()) sync({ auto: true });
})();
