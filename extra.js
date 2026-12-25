// 威脅掃描、開局老毛病、lichess 同類題、複習間隔
import { Chess } from "./chess.js";
import { exchange, replay, uci, VALUE } from "./analysis.js";

/* ---------- 複習間隔：依對錯、速度、提示調整 ---------- */
export const intervalOf = c => c ? c.iv ?? [0, 1, 3, 7, 14, 30, 60][c.box || 0] : 0;
export const levelOf = c => { const d = intervalOf(c); return d >= 14 ? 4 : d >= 7 ? 3 : d >= 3 ? 2 : d >= 1 ? 1 : 0; };
/** how: again 答錯 / hard 看了箭頭或想很久 / good / easy 很快答對 */
export function schedule(card, how) {
  const c = { ...(card || {}) }, iv = intervalOf(c); let ease = c.ease ?? 2.2;
  if (how === "again") { ease = Math.max(1.4, ease - .2); c.iv = 0; c.lapses = (c.lapses || 0) + 1; }
  else if (!iv) c.iv = { hard: 1, good: 2, easy: 4 }[how];
  else if (how === "hard") { ease = Math.max(1.4, ease - .1); c.iv = Math.max(1, iv * 1.2); }
  else { if (how === "easy") ease = Math.min(3, ease + .1); c.iv = Math.max(iv + 1, iv * ease * (how === "easy" ? 1.3 : 1)); }
  c.iv = Math.min(120, Math.round(c.iv)); c.ease = +ease.toFixed(2); delete c.box;
  return c;
}

/* ---------- 威脅掃描 ---------- */
/** 換對方走（空一步）。被將軍時不能空步，回傳 null */
function pass(fen) {
  const f = fen.split(" ");
  if (new Chess(fen).inCheck()) return null;
  f[1] = f[1] === "w" ? "b" : "w"; f[3] = "-";
  try { return new Chess(f.join(" ")).fen(); } catch { return null; }
}
/** mode "mine"：我哪些子會被吃虧地吃掉；"foe"：我能賺到對手哪些子 */
export function targets(fen, mode) {
  const f = mode === "mine" ? pass(fen) : fen; if (!f) return null;
  const c = new Chess(f), out = [];
  for (const m of c.moves({ verbose: true })) if (m.captured && !m.flags.includes("e") && !out.includes(m.to) && exchange(f, m.to) > 0) out.push(m.to);
  // 箭頭畫吃完賺最多的那顆子，一樣多就用比較小的子
  const best = s => c.moves({ verbose: true }).filter(m => m.to === s && m.captured).map(m => [m.from, VALUE[m.captured] - exchange(m.after, s), VALUE[m.piece]]).sort((a, b) => b[1] - a[1] || a[2] - b[2])[0][0];
  return { squares: out, from: Object.fromEntries(out.map(s => [s, best(s)])) };
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
/**
 * 用引擎核對答案。換子算出來「會賺」的，吃完必須真的比較好；沒列出的，吃了不能暗藏便宜。
 * 有爭議的題目回傳 false，直接不出。
 */
export async function verified(q, ask) {
  const swap = f => { const p = f.split(" "); p[1] = p[1] === "w" ? "b" : "w"; p[3] = "-"; return p.join(" "); };
  const other = swap(q.fen), hit = q.mode === "mine" ? other : q.fen, calm = q.mode === "mine" ? q.fen : other;
  let c; try { new Chess(calm); c = new Chess(hit); } catch { return false; }
  if (new Chess(q.fen).inCheck()) return false;
  const cp = r => r.mate != null ? (r.mate > 0 ? 2000 : -2000) : Math.max(-2000, Math.min(2000, r.cp));
  const base = -cp(await ask(calm, 12)); if (Math.abs(base) > 1200) return false;
  const best = {};
  for (const m of c.moves({ verbose: true })) if (m.captured && !m.flags.includes("e")) best[m.to] = Math.max(best[m.to] ?? -9999, -cp(await ask(m.after, 12)));
  return Object.entries(best).every(([s, v]) => q.squares.includes(s) ? v >= base + 70 : v <= base + 90);
}
/** 從自己的對局出題，優先挑你真的漏看過的局面 */
export function scanSet(games, n = 10) {
  const missed = shuffle(games.flatMap(g => g.mistakes.filter(m => m.cats.some(c => ["left", "m:hang"].includes(c))).map(m => ({ fen: m.fen, mode: m.cats.includes("left") ? "mine" : "foe", last: m.last, g, me: g.me }))));
  const random = shuffle([...games.slice(0, 60), ...games.slice(0, 60)]).map((g, i) => {
    const moves = replay(g.start, g.uci), pool = moves.filter((m, k) => m.color === g.me && k > 9), m = pool[Math.random() * pool.length | 0];
    return m && { fen: m.before, mode: i % 3 ? "mine" : "foe", last: g.uci[moves.indexOf(m) - 1], g, me: g.me };
  }).filter(Boolean);
  const out = [], seen = new Set(); let empty = 0;
  const take = (list, max) => { for (const q of list) {
    if (out.length >= max) return;
    if (seen.has(q.fen)) continue;
    const t = targets(q.fen, q.mode); if (!t || t.squares.length > 4) continue;
    if (!t.squares.length && empty >= n * .2) continue;
    if (!t.squares.length) empty++;
    seen.add(q.fen); out.push({ ...q, ...t });
  } };
  for (let i = 1; out.length < n && i < 8; i++) { take(missed.splice(0, 6), Math.min(n, out.length + 3)); take(random.splice(0, 10), Math.min(n, out.length + 3)); }
  return out;
}

/* ---------- 開局老毛病：同一局面反覆走出虧損的同一步 ---------- */
let leakCache = [null, null];
export function openingLeaks(games) {
  const sig = games.map(g => g.id).join(); if (leakCache[0] === sig) return leakCache[1];
  const seen = new Map();
  for (const g of games) replay(g.start, g.uci.slice(0, 24)).forEach((m, i) => {
    if (m.color !== g.me) return;
    const k = m.before.split(" ").slice(0, 4).join(" ") + uci(m), o = seen.get(k) || { fen: m.before, san: m.san, u: uci(m), n: 0, loss: 0, move: +m.before.split(" ")[5], last: i ? g.uci[i - 1] : null, g };
    o.n++; o.loss += g.wp[i] - g.wp[i + 1]; seen.set(k, o);
  });
  const list = [...seen.values()].map(o => ({ ...o, loss: o.loss / o.n })).filter(o => o.n >= 2 && o.loss >= .06).sort((a, b) => b.n * b.loss - a.n * a.loss).slice(0, 6);
  leakCache = [sig, list];
  return list;
}

/* ---------- lichess 同類題 ---------- */
const ANGLE = { into: "hangingPiece", left: "hangingPiece", hang: "hangingPiece", mate: "mateIn1", backrank: "backRankMate", fork: "fork", pin: "pin", skewer: "skewer",
  discovered: "discoveredAttack", trapped: "trappedPiece", promotion: "promotion", combo: "crushing", stale: "mateIn2", open: "opening", other: "middlegame" };
export const angleOf = cat => ANGLE[cat.replace(/^[am]:/, "")] || "hangingPiece";
const CATOF = { hangingPiece: "m:hang", mateIn1: "m:mate", mateIn2: "m:mate", backRankMate: "m:backrank", fork: "m:fork", pin: "m:pin", skewer: "m:skewer", discoveredAttack: "m:discovered", trappedPiece: "m:trapped", promotion: "m:promotion", crushing: "m:combo", opening: "m:combo", middlegame: "m:combo" };

export function fromLichess({ game, puzzle }, angle) {
  const c = new Chess(); c.loadPgn(game.pgn);
  const m = c.history({ verbose: true })[puzzle.initialPly], pv = replay(m.after, puzzle.solution).map(uci);
  if (!pv.length) return null;
  const line = pv.slice(0, 5);
  return { ext: "lichess", id: puzzle.id, fen: m.after, last: uci(m), pv, line, best: pv[0], bestSan: replay(m.after, [pv[0]])[0].san, played: null, ref: [], cats: [CATOF[angle]], why: "", rating: puzzle.rating };
}
export async function similar(angle, difficulty) {
  let r;
  try { r = await fetch(`https://lichess.org/api/puzzle/batch/${angle}?nb=40&difficulty=${difficulty}`); } catch { throw new Error("連不到 lichess，檢查網路後再試。"); }
  if (r.status === 429) throw new Error("lichess 暫時限制抓題，一分鐘後再試。");
  if (!r.ok) throw new Error(`lichess 沒有回應（${r.status}），稍後再試。`);
  const { puzzles } = await r.json();
  return puzzles.filter(p => !(angle === "hangingPiece" && p.puzzle.themes.some(t => /^mate/.test(t))))
    .map(p => { try { return fromLichess(p, angle); } catch { return null; } }).filter(Boolean);
}

/* ---------- 練習有沒有用：比較開始練之前和之後的實戰 ---------- */
export const TRAIN_N = 5;
const NEED_BEFORE = 10, NEED_AFTER = 20;
const playedAt = g => Date.parse(`${g.date}T${g.time || "12:00:00"}Z`);
/** start 之後的對局和之前的比，差距大於隨機波動才下結論 */
export function effect(games, cat, start) {
  const sum = l => { const moves = l.reduce((s, g) => s + g.moves, 0), n = l.reduce((s, g) => s + g.mistakes.filter(m => m.cats[0] === cat).length, 0); return { games: l.length, moves, n, rate: moves ? n / moves * 100 : 0 }; };
  const known = games.filter(g => playedAt(g)), b = sum(known.filter(g => playedAt(g) < start)), a = sum(known.filter(g => playedAt(g) >= start));
  if (a.games < NEED_AFTER || b.games < NEED_BEFORE) return { state: "wait", need: Math.max(0, NEED_AFTER - a.games), b, a };
  // 兩段的總次數固定時，後段次數服從二項分布，用常態近似檢定
  const n = a.n + b.n, p = a.moves / (a.moves + b.moves), z = n ? (a.n - n * p) / Math.sqrt(n * p * (1 - p)) : 0;
  return { state: n < 8 || Math.abs(z) < 2 ? "same" : z < 0 ? "better" : "worse", b, a };
}
