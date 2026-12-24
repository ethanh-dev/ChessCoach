import { Chess } from "./chess.js";
import { Engine } from "./engine.js";
import { analyzeGame, isGood, uci, NAME } from "./analysis.js";
import { getGame, putGame, local } from "./store.js";

const CAT = {
  moved_into: ["把子走到會被吃的地方", "走之前先看：目標格有誰盯著？有沒有人保護？"],
  left_hanging: ["沒顧到被攻擊的子", "對手每走一步，先問：他現在威脅什麼？"],
  fork: ["被對手一子雙攻", "留意對手的馬和后能跳到哪裡。"],
  allowed_mate: ["讓對手有將死機會", "走之前檢查自己王附近的所有將軍。"],
  missed_mate: ["錯過將死", "優勢時先掃一遍所有將軍。"],
  missed_capture: ["漏吃可以賺的子", "每步都掃一遍自己能吃的子。"],
  missed_tactic: ["錯過戰術", "按順序找：將軍、吃子、威脅。"],
  other: ["局面判斷失誤", "規則判斷不出原因，建議回原對局研究。"],
};
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const link = (url, text) => /^https:\/\//.test(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener">${text}</a>` : text;

let user = "", games = [], running = null;

/* ---------- 抓取 ---------- */
async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(r.status === 404 ? "找不到這個使用者名稱" : `chess.com 回應 ${r.status}`);
  return r.json();
}
async function fetchGames(name, count, tclass) {
  const { archives } = await getJson(`https://api.chess.com/pub/player/${encodeURIComponent(name.toLowerCase())}/games/archives`);
  const out = [];
  for (const url of archives.reverse()) {
    status(`抓取 ${url.split("/").slice(-2).join("/")} 的對局…`);
    const month = (await getJson(url)).games
      .filter(g => g.rules === "chess" && g.pgn && (tclass ? g.time_class === tclass : g.time_class !== "bullet"))
      .sort((a, b) => b.end_time - a.end_time);
    out.push(...month.map(g => ({ pgn: g.pgn, tclass: g.time_class, id: g.url })));
    if (out.length >= count) break;
  }
  return out.slice(0, count);
}
const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36) + s.length; };
const splitPgn = text => text.trim().split(/\r?\n\s*\r?\n(?=\[Event )/).filter(Boolean)
  .map(pgn => ({ pgn, tclass: "", id: hash(pgn) }));

/* ---------- 分析 ---------- */
const status = t => { $("#status").textContent = t; $("#side-status").textContent = t; };
const workers = () => Math.max(1, Math.min(/Android|iPhone|iPad/.test(navigator.userAgent) ? 2 : 4, (navigator.hardwareConcurrency || 2) - 1));

async function run(e) {
  e.preventDefault();
  if (running) return;
  const name = $("#user").value.trim(), depth = +$("#depth").value, count = +$("#count").value;
  if (!name) return;
  const job = running = { engines: [], stopped: false };
  $("#go").disabled = true; $("#stop").hidden = false; $("#prog").hidden = false; $("#prog").value = 0;
  let lock;
  try {
    lock = await navigator.wakeLock?.request("screen").catch(() => null);
    const pasted = $("#pgn").value.trim();
    const list = pasted ? splitPgn(pasted).slice(0, count) : await fetchGames(name, count, $("#tclass").value);
    if (job.stopped) return;
    if (!list.length) throw new Error("沒有符合條件的對局");
    if (name.toLowerCase() !== user.toLowerCase()) queue = null;
    user = name; local.set("cwa:user", name); $("#who").textContent = name;
    const slots = new Array(list.length), keys = [];
    let next = 0, done = 0, failed = 0, fatal = null;
    const t0 = performance.now();
    const show = () => { games = slots.filter(Boolean); report(); };
    const work = async () => {
      let engine;
      while (next < list.length && !job.stopped && !fatal) {
        const i = next++, item = list[i];
        const key = `v1|${name.toLowerCase()}|d${depth}|${item.id}`;
        let r = await getGame(key);
        if (r === undefined) {
          try {
            if (!engine) { engine = new Engine(); job.engines.push(engine); await engine.ready; }
            r = await analyzeGame(engine, item.pgn, name, depth, item.tclass);
            await putGame(key, r);
          } catch (err) {
            if (job.stopped) return;
            if (engine?.dead) { fatal = err; return; }
            console.warn(err); failed++; r = null;
          }
        }
        if (r) { slots[i] = r; keys[i] = key; }
        done++;
        $("#prog").value = done / list.length;
        status(`已完成 ${done}/${list.length} 盤（${Math.round((performance.now() - t0) / 1000)} 秒）`);
        show();
      }
    };
    status(`開始分析 ${list.length} 盤…`);
    await Promise.all(Array.from({ length: Math.min(workers(), list.length) }, work));
    if (fatal) throw fatal;
    show();
    local.set("cwa:keys:" + name.toLowerCase(), keys.filter(Boolean));
    if (!games.length) throw new Error(`沒有可分析的對局，請確認名稱「${name}」和棋譜一致`);
    if (!job.stopped) status(`完成，共 ${games.length} 盤` + (failed ? `（${failed} 盤讀取失敗已略過）` : ""));
  } catch (err) {
    status("發生錯誤：" + (err instanceof TypeError ? "連不到 chess.com，請檢查網路或改貼 PGN" : err.message));
  } finally {
    job.engines.forEach(x => x.stop());
    lock?.release().catch(() => {});
    running = null; $("#go").disabled = false; $("#stop").hidden = true; $("#prog").hidden = true;
    if (!$("#quiz").hidden && !cur) { build(); next(); }
    else if (!$("#setup").hidden && games.length && !job.stopped) tab("report");
  }
}
$("#form").onsubmit = run;
$("#stop").onclick = () => {
  if (!running) return;
  running.stopped = true; running.engines.forEach(x => x.stop());
  status("已停止，完成的部分有保留");
};

/* ---------- 報告 ---------- */
const big = () => games.flatMap(g => g.mistakes.filter(m => m.level !== "小失誤").map(m => ({ ...m, g })));
const group = (arr, f) => { const o = new Map(); for (const x of arr) { const k = f(x); if (k == null) continue; (o.get(k) || o.set(k, []).get(k)).push(x); } return o; };
const table = (head, rows) => `<table><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
const bar = (v, max) => `<div class="bar" style="width:${max ? v / max * 100 : 0}%"></div>`;
const card = (t, b, n) => `<div class="card"><h2>${t}</h2>${b}${n ? `<div class="mute">${n}</div>` : ""}</div>`;
const counts = (list, keys, f) => { const g = group(list, f), max = Math.max(1, ...keys.map(k => g.get(k)?.length || 0)); return keys.map(k => [k, g.get(k)?.length || 0, bar(g.get(k)?.length || 0, max)]); };
const nBig = g => g.mistakes.filter(m => m.level !== "小失誤").length;
const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "-";

function report() {
  if (!games.length) { $("#report").innerHTML = ""; return; }
  const all = big(), tally = r => games.filter(g => g.result === r).length;
  const cats = [...group(all, m => m.cat)].sort((a, b) => b[1].length - a[1].length);
  const top = cats.filter(c => c[0] !== "other").slice(0, 3);
  let h = `<div class="mute">${esc(user)}｜${games.length} 盤｜勝 ${tally("勝")}・和 ${tally("和")}・負 ${tally("負")}</div>`;
  if (games.length < 30) h += `<div class="card">⚠️ 目前只有 ${games.length} 盤，統計僅供參考，建議 30 盤以上。</div>`;
  h += card("最該先改的事", top.length ? `<ol>${top.map(([k, v]) => `<li><b>${CAT[k][0]}</b>（${v.length} 次）<br>${CAT[k][1]}<br><button data-drill="${k}">練這一類</button></li>`).join("")}</ol>` : "沒有找到可歸類的大失誤。");
  h += card("失誤類型", table(["類型", "次數", ""], cats.map(([k, v]) => [CAT[k][0], v.length, bar(v.length, cats[0][1].length)])), "只計勝率掉 20% 以上的失誤。類型由規則推測，可能誤判。");
  h += card("哪個階段最常出錯", table(["階段", "次數", ""], counts(all, ["開局", "中局", "殘局"], m => m.phase)));
  if (all.some(m => m.clock))
    h += card("失誤時剩多少時間", table(["剩餘時間", "次數", ""], counts(all, ["剩 50% 以上", "剩 20–50%", "剩 20% 以下", "剩不到 30 秒"], m => m.clock)), "這是次數，不是失誤率。");
  const stat = (k, v) => [esc(k), v.length, pct(v.filter(g => g.result === "勝").length, v.length), (v.reduce((s, g) => s + nBig(g), 0) / v.length).toFixed(1)];
  const cols = ["", "盤數", "勝率", "每盤失誤"];
  h += card("執白 vs 執黑", table(cols, [...group(games, g => g.color)].map(([k, v]) => stat("執" + k, v))));
  h += card("常用開局", table(cols, [...group(games, g => g.color + "｜" + g.opening)].sort((a, b) => b[1].length - a[1].length).slice(0, 10).map(([k, v]) => stat(k, v))), "盤數少的開局，勝率參考價值低。");
  const had = games.filter(g => g.hadWin), lost = had.filter(g => g.result !== "勝");
  h += card("優勢有沒有拿下", `取得明顯優勢的 ${had.length} 盤中，有 <b>${lost.length}</b> 盤沒贏（${pct(lost.length, had.length)}）。<div class="mute">${lost.slice(0, 5).map(g => link(g.url, `${esc(g.date)} vs ${esc(g.opp)}`)).join("、")}</div>`);
  const months = [...group(games, g => g.date.slice(0, 7))].sort().map(([k, v]) => {
    const n = v.reduce((s, g) => s + g.moves, 0); return [k, v.length, n ? v.reduce((s, g) => s + nBig(g), 0) / n * 40 : 0];
  });
  const mx = Math.max(...months.map(m => m[2]));
  h += card("各月份（每 40 步的失誤數，越低越好）", table(["月份", "盤數", "失誤", ""], months.map(m => [esc(m[0]), m[1], m[2].toFixed(1), bar(m[2], mx)])));
  $("#report").innerHTML = h;
}
$("#report").onclick = e => {
  const k = e.target.dataset.drill;
  if (k) { filter = "cat:" + k; tab("quiz"); build(); next(); }
};

/* ---------- 複習 ---------- */
const DAY = [0, 1, 3, 7, 14, 30, 60], LIMIT = 15;
let queue = null, cur = null, sel = null, state = "ask", filter = "", judge = null, token = 0;
const key = () => "cwa:progress:" + user.toLowerCase();
const progress = () => local.get(key(), { cards: {}, log: {} });
const day = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv"); };
const puzzles = () => [...new Map(big().filter(m => m.wb >= .15).map(m => [m.fen, m])).values()].sort((a, b) => b.drop - a.drop);
const match = m => { if (!filter) return true; const [k, v] = filter.split(":"); return k === "cat" ? m.cat === v : k === "phase" ? m.phase === v : m.g.color + "｜" + m.g.opening === v; };

function build(extra = 0) {
  const s = progress(), t = day(), pool = puzzles().filter(match);
  const due = pool.filter(p => s.cards[p.fen]?.due <= t), fresh = pool.filter(p => !s.cards[p.fen]);
  queue = [...due, ...fresh.slice(0, extra || Math.max(0, LIMIT - (s.log[t] || 0) - due.length))].map(p => ({ ...p }));
}
function filterBox() {
  const p = puzzles(), opt = (v, label) => `<option value="${esc(v)}"${v === filter ? " selected" : ""}>${esc(label)}</option>`;
  return `<label>練習範圍<select id="filter">${opt("", `全部（${p.length} 題）`)}
    ${[...group(p, m => m.cat)].map(([k, v]) => opt("cat:" + k, `類型：${CAT[k][0]}（${v.length}）`)).join("")}
    ${[...group(p, m => m.phase)].map(([k, v]) => opt("phase:" + k, `階段：${k}（${v.length}）`)).join("")}
    ${[...group(p, m => m.g.color + "｜" + m.g.opening)].filter(x => x[1].length > 1).map(([k, v]) => opt("op:" + k, `開局：${k}（${v.length}）`)).join("")}
  </select></label>`;
}
const squares = u => u ? [u.slice(0, 2), u.slice(2, 4)] : [];
let arrows = [], started = 0;
const flipped = () => cur.fen.split(" ")[1] === "b";
const center = s => { let x = "abcdefgh".indexOf(s[0]), y = 8 - +s[1]; if (flipped()) { x = 7 - x; y = 7 - y; } return [x + .5, y + .5]; };
function arrow(u, color) {
  const [x1, y1] = center(u.slice(0, 2)), [x2, y2] = center(u.slice(2, 4));
  const len = Math.hypot(x2 - x1, y2 - y1), deg = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI, tip = len, neck = len - .5;
  return `<path transform="translate(${x1} ${y1}) rotate(${deg})" d="M0 -.1H${neck}V-.34L${tip} 0L${neck} .34V.1H0A.1 .1 0 0 1 0 -.1Z" fill="${color}"/>`;
}
const BLUE = "rgba(40,62,140,.68)", RED = "rgba(190,55,35,.72)";
function draw(fen, marks = [], list = []) {
  const chess = new Chess(fen);
  const files = [..."abcdefgh"], ranks = [8, 7, 6, 5, 4, 3, 2, 1];
  if (flipped()) { files.reverse(); ranks.reverse(); }
  const targets = sel ? chess.moves({ square: sel, verbose: true }).map(m => m.to) : [];
  $("#board").innerHTML = ranks.map((r, i) => files.map((f, j) => {
    const s = f + r, p = chess.get(s);
    const c = ["sq", ("abcdefgh".indexOf(f) + r) % 2 ? "d" : "l", marks.includes(s) ? "last" : "", sel === s ? "sel" : "", targets.includes(s) ? "to" : ""].join(" ");
    return `<div class="${c}" data-s="${s}" aria-label="${s}${p ? (p.color === "w" ? "白" : "黑") + NAME[p.type] : ""}">${p ? `<span class="pc pc-${p.color}${p.type}"></span>` : ""}${j === 0 ? `<span class="coord rank">${r}</span>` : ""}${i === 7 ? `<span class="coord file">${f}</span>` : ""}</div>`;
  }).join("")).join("");
  arrows = list;
  $("#arrows").innerHTML = list.map(([u, col]) => arrow(u, col)).join("");
}
setInterval(() => {
  const el = $("#clock");
  if (!el || state !== "ask" || $("#quiz").hidden || document.hidden) return;
  started++; el.textContent = `${Math.floor(started / 60)}:${String(started % 60).padStart(2, "0")}`;
}, 1000);

const pips = box => `<div class="pips">${[1, 2, 3, 4].map(i => `<i class="${box >= i ? "full" : ""}"></i>`).join("")}<span>熟練度 ${Math.min(box, 4)}/4</span></div>`;
const analysisUrl = fen => "https://lichess.org/analysis/" + fen.replaceAll(" ", "_");
let total = 0;

function next() {
  token++; sel = null; state = "ask"; cur = queue?.[0] || null; started = 0;
  if (!cur) {
    const p = puzzles().filter(match), s = progress();
    $("#quiz").innerHTML = `<div class="card" style="max-width:520px;margin:auto">${p.length
      ? `<h2>這個範圍今天做完了</h2>共 ${p.length} 題，練過 ${p.filter(x => s.cards[x.fen]).length} 題。${p.some(x => !s.cards[x.fen]) ? `<div class="actions"><button id="more" class="primary">再練 10 題新的</button></div>` : ""}<div style="margin-top:16px">${filterBox()}</div>`
      : `<h2>還沒有題目</h2>先到「同步對局」分析你的棋。`}</div>`;
    total = 0;
    return;
  }
  total = Math.max(total, queue.length);
  const white = cur.fen.split(" ")[1] === "w", box = progress().cards[cur.fen]?.box || 0;
  $("#quiz").innerHTML = `<div class="drill">
    <div class="stage">
      <div class="frame"><div id="board"></div><svg id="arrows" viewBox="0 0 8 8"></svg></div>
      <div id="promo"></div>
      <div class="under"><span id="clock">0:00</span><button id="hint" aria-pressed="false">提示</button><button id="give">看答案</button><a href="${esc(analysisUrl(cur.fen))}" target="_blank" rel="noopener">分析局面</a></div>
    </div>
    <div class="card side">
      <div class="head"><h2>今日失誤</h2><span>剩 ${queue.length} 題</span></div>
      <div class="track"><div style="width:${(1 - queue.length / total) * 100}%"></div></div>
      ${pips(box)}
      <div class="turn"><i class="${white ? "w" : "b"}"></i>輪到${white ? "白" : "黑"}方</div>
      <div>出自你對 ${esc(cur.g.opp)} 的對局，${esc(cur.g.date)} 第 ${cur.move} 手。</div>
      <div id="msg" class="mute">找出好的一步。點棋子再點目的格，或直接拖過去。</div>
      <div class="actions" id="btns"></div>
      ${filterBox()}
    </div></div>`;
  draw(cur.fen, squares(cur.last));
}

async function answer(move) {
  if (state !== "ask") return;
  state = "judging"; sel = null;
  const my = token, p = cur;
  draw(move ? move.after : p.fen, move ? [move.from, move.to] : []);
  $("#promo").innerHTML = ""; $("#btns").innerHTML = ""; $("#msg").className = "";
  let good = false, punish = [];
  if (move) {
    const u = uci(move);
    if (u === p.best || new Chess(move.after).isCheckmate()) good = true;
    else if (u !== p.played) {
      $("#msg").textContent = "引擎判斷中…";
      try {
        judge ||= new Engine();
        const depth = +$("#depth").value, c = new Chess(move.after);
        const top = await judge.analyse(p.fen, depth);
        const res = c.isDraw() || c.isStalemate() ? { cp: 0, mate: null, pv: [] } : await judge.analyse(move.after, depth);
        good = isGood(top, res);
        punish = res.pv;
      } catch (err) {
        if (my !== token) return;
        judge = null; state = "ask"; draw(p.fen, squares(p.last));
        $("#msg").textContent = "引擎出錯，請再走一次：" + err.message; return;
      }
    } else {
      try { judge ||= new Engine(); punish = (await judge.analyse(move.after, 10)).pv; } catch { judge = null; }
    }
  }
  if (my !== token) return;  // 判斷途中已換題
  const s = progress(), c = s.cards[p.fen] || { box: 0 }, first = !p.retry;
  if (first) {
    if (!s.cards[p.fen]) s.log = { [day()]: (s.log[day()] || 0) + 1 };
    c.box = good ? Math.min(Math.max(1, c.box + (p.hinted ? 0 : 1)), 6) : 1;
    c.due = day(DAY[c.box]);
    s.cards[p.fen] = c; local.set(key(), s);
  }
  queue.shift();
  if (!good) queue.push({ ...p, retry: true, hinted: false });
  state = "done";
  $("#msg").innerHTML = `${move ? `<div class="${good ? "ok" : "no"}">${good ? "答對了" : "還不夠好"}：${esc(move.san)}</div>` : ""}
    <div>引擎首選：<b>${esc(p.bestSan)}</b></div>
    <div>當時你走了 <b>${esc(p.playedSan)}</b>（${p.level}，${CAT[p.cat][0]}）</div>
    <div class="mute">${esc(p.why)}</div>
    <div class="mute">${good ? (first ? `${DAY[c.box]} 天後再考` : "這輪通過") : "這輪結束前會再考一次"} ${link(p.g.url, "看原對局")}</div>`;
  if (!move) draw(p.fen, squares(p.last), [[p.best, BLUE]]);
  if (first) $(".pips").outerHTML = pips(good ? c.box : 0);
  $("#btns").innerHTML = `<button id="show">看最佳走法</button>${!good && move && punish.length ? `<button id="punish">看對手怎麼回應</button>` : ""}<button id="nx" class="primary">下一題</button>`;
  if (innerWidth <= 720) $("#nx").scrollIntoView({ block: "nearest", behavior: "smooth" });
  $("#btns").dataset.after = move?.after || ""; $("#btns").dataset.reply = punish[0] || "";
}

function tryMove(fen, u) {
  const c = new Chess(fen);
  return c.moves({ verbose: true }).find(m => uci(m) === u);
}
function click(s) {
  if (state !== "ask") return;
  const chess = new Chess(cur.fen), keep = arrows;
  if (sel) {
    const opts = chess.moves({ square: sel, verbose: true }).filter(m => m.to === s);
    if (opts.length === 1) return answer(opts[0]);
    if (opts.length > 1) {
      $("#promo").innerHTML = opts.map(m => `<button data-u="${uci(m)}" class="pc-${m.color}${m.promotion}" style="background-size:cover" aria-label="升變成${NAME[m.promotion]}"></button>`).join("");
      return;
    }
  }
  sel = chess.get(s)?.color === chess.turn() ? s : null;
  $("#promo").innerHTML = ""; draw(cur.fen, squares(cur.last), keep);
}
let dragFrom = null;
$("#quiz").onpointerdown = e => {
  const sq = e.target.closest("[data-s]");
  if (!sq || e.button) return;
  e.preventDefault(); dragFrom = sq.dataset.s; click(dragFrom);
};
addEventListener("pointerup", e => {
  const sq = document.elementFromPoint(e.clientX, e.clientY)?.closest("#board [data-s]");
  if (dragFrom && sq && sq.dataset.s !== dragFrom && sel === dragFrom) click(sq.dataset.s);
  dragFrom = null;
});
$("#quiz").onclick = e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.u) return answer(tryMove(cur.fen, b.dataset.u));
  if (b.id === "hint" && state === "ask") {
    cur.hinted = true; b.setAttribute("aria-pressed", "true"); b.textContent = "已提示";
    $("#msg").textContent = CAT[cur.cat][1];
    draw(cur.fen, squares(cur.last), [[cur.best, BLUE]]);
  }
  if (b.id === "give") answer(null);
  if (b.id === "nx") next();
  if (b.id === "show" && state === "done") draw(cur.fen, squares(cur.last), [[cur.best, BLUE]]);
  if (b.id === "punish") {
    const { after, reply } = $("#btns").dataset;
    if (reply) draw(after, [], [[reply, RED]]);
  }
  if (b.id === "more") { build(10); next(); }
};
$("#quiz").onchange = e => { if (e.target.id === "filter") { filter = e.target.value; build(); next(); } };

/* ---------- 分頁、備份、啟動 ---------- */
function tab(t) {
  for (const x of ["setup", "report", "quiz"]) { $("#" + x).hidden = x !== t; $("#t-" + x).classList.toggle("on", x === t); }
}
const openQuiz = () => { tab("quiz"); if (!queue || !cur) { build(); next(); } };
$("#t-setup").onclick = () => tab("setup");
$("#t-report").onclick = () => { tab("report"); if (!games.length) $("#report").innerHTML = card("還沒有資料", "先到「同步對局」分析你的棋。"); };
$("#t-quiz").onclick = openQuiz;

$("#exp").onclick = () => {
  if (!games.length) return status("還沒有資料可以匯出");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "cwa", user, games, progress: progress() })], { type: "application/json" }));
  a.download = `chess-backup-${user}.json`; a.click();
};
$("#imp").onclick = () => $("#file").click();
$("#file").onchange = async e => {
  try {
    if (running) throw new Error("請先停止分析");
    const d = JSON.parse(await e.target.files[0].text());
    if (d.app !== "cwa" || !Array.isArray(d.games) || !d.games.every(g => Array.isArray(g.mistakes))) throw new Error("這不是備份檔");
    user = d.user; games = d.games;
    const keys = games.map((g, i) => `v1|${user.toLowerCase()}|import|${g.url || i}`);
    await Promise.all(games.map((g, i) => putGame(keys[i], g)));
    local.set("cwa:user", user); local.set("cwa:keys:" + user.toLowerCase(), keys);
    local.set(key(), d.progress || { cards: {}, log: {} });
    $("#user").value = user; $("#who").textContent = user; queue = null; cur = null; report(); tab("report"); status(`已匯入 ${games.length} 盤`);
  } catch (err) { status("匯入失敗：" + err.message); }
  e.target.value = "";
};

(async () => {
  tab("setup");
  const saved = local.get("cwa:user", "");
  if (!saved) return;
  user = saved; $("#user").value = saved; $("#who").textContent = saved;
  const list = await Promise.all(local.get("cwa:keys:" + saved.toLowerCase(), []).map(getGame));
  games = list.filter(Boolean); report();
  if (games.length) { status(`已載入 ${games.length} 盤`); openQuiz(); }
})();
