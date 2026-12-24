// 棋盤判斷與失誤分類
import { Chess } from "./chess.js";

export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export const NAME = { p: "兵", n: "馬", b: "象", r: "車", q: "后", k: "王" };

export const winp = s => s.mate != null ? (s.mate > 0 ? 1 : 0)
  : 1 / (1 + Math.exp(-0.00368208 * Math.max(-2000, Math.min(2000, s.cp))));

/** 複習判分：勝率與分數都要接近首選。大優局面勝率幾乎不變，所以另外看分數差 */
export function isGood(top, mine) { // mine 是走完後「對手視角」的分數
  if (top.mate > 0) return mine.mate != null && mine.mate <= 0;
  if (mine.mate != null) return mine.mate <= 0;
  return winp(top) - (1 - winp(mine)) <= .05 && top.cp + mine.cp <= 120;
}

export const uci = m => m.from + m.to + (m.promotion || "");
export const findMove = (fen, u) => new Chess(fen).moves({ verbose: true }).find(m => uci(m) === u);

/** 輪到走的一方在 sq 上一路換子，最多淨賺幾分 */
export function exchange(fen, sq) {
  const caps = new Chess(fen).moves({ verbose: true }).filter(m => m.to === sq && m.captured);
  if (!caps.length) return 0;
  const m = caps.reduce((a, b) => VALUE[b.piece] < VALUE[a.piece] ? b : a);
  return Math.max(0, VALUE[m.captured] - exchange(m.after, sq));
}
const captureGain = m => m.captured ? VALUE[m.captured] - exchange(m.after, m.to) : 0;

/** 走完 m 後，那顆子同時威脅哪些值錢目標 */
export function forkTargets(m) {
  if (exchange(m.after, m.to) > 0) return [];
  const after = new Chess(m.after), me = m.color, foe = after.turn(), hits = [];
  const mine = after.get(m.to).type;
  for (const row of after.board()) for (const p of row) {
    if (!p || p.color !== foe || !after.attackers(p.square, me).includes(m.to)) continue;
    if (p.type === "k" || VALUE[p.type] > VALUE[mine] || (p.type !== "p" && !after.attackers(p.square, foe).length))
      hits.push(NAME[p.type] + p.square);
  }
  return hits.length >= 2 ? hits : [];
}

export function classify(played, best, reply, before, after) {
  if (before.mate > 0 && !(after.mate > 0))
    return ["missed_mate", `這裡有 ${before.mate} 步內將死的機會，從 ${best.san} 開始。`];
  if (after.mate != null && after.mate < 0 && !(before.mate < 0))
    return ["allowed_mate", `這步讓對手有將死的手段${reply ? `，從 ${reply.san} 開始` : ""}。`];
  if (reply) {
    const gain = captureGain(reply);
    if (gain >= 2 || (gain >= 1 && reply.captured !== "p")) {
      const what = NAME[reply.captured] + reply.to;
      return reply.to === played.to
        ? ["moved_into", `${what} 走過去之後會被 ${reply.san} 吃掉，划不來。`]
        : ["left_hanging", `沒顧到 ${what}，對手可以 ${reply.san} 賺子。`];
    }
    const hits = forkTargets(reply);
    if (hits.length) return ["fork", `對手可以 ${reply.san}，同時威脅 ${hits.join("、")}。`];
  }
  if (captureGain(best) >= 1) return ["missed_capture", `可以用 ${best.san} 吃子得利，你沒有吃。`];
  const hits = forkTargets(best);
  if (hits.length) return ["missed_tactic", `${best.san} 能同時威脅 ${hits.join("、")}。`];
  if (/[+#]/.test(best.san)) return ["missed_tactic", `有強力的將軍手段 ${best.san}。`];
  return ["other", `屬於局面判斷或計畫上的失誤，較好的走法是 ${best.san}。`];
}

export function phaseOf(fen) {
  const [placement, , , , , num] = fen.split(" ");
  const heavy = [...placement.toLowerCase()].reduce((s, c) => s + ("nbrq".includes(c) ? VALUE[c] : 0), 0);
  return heavy <= 14 ? "殘局" : +num <= 12 ? "開局" : "中局";
}

export function openingName(h) {
  const slug = (h.ECOUrl || "").replace(/\/$/, "").split("/").pop();
  if (!slug) return h.Opening || h.ECO || "未知開局";
  const words = [];
  for (const w of slug.split("-")) {
    if (/^\d|^\.\.\./.test(w)) break;
    words.push(w);
    if (/^(Game|Defense|Opening|Gambit|Attack|System)$/.test(w)) break;
  }
  return words.slice(0, 5).join(" ") || "未知開局";
}

const clockBucket = (left, base) => left == null || !base ? null
  : left < 30 ? "剩不到 30 秒" : left / base >= .5 ? "剩 50% 以上" : left / base >= .2 ? "剩 20–50%" : "剩 20% 以下";

export function parsePgn(pgn) {
  const game = new Chess();
  game.loadPgn(pgn);
  return { headers: game.getHeaders(), moves: game.history({ verbose: true }) };
}

/** 分析一盤。回傳 null 表示不是這位玩家的棋或步數太少 */
export async function analyzeGame(engine, pgn, user, depth, tclass) {
  const { headers: h, moves } = parsePgn(pgn);
  const u = user.toLowerCase();
  const me = h.White?.toLowerCase() === u ? "w" : h.Black?.toLowerCase() === u ? "b" : null;
  if (!me || moves.length < 6 || (h.Variant && !/^(standard|chess)$/i.test(h.Variant))) return null;

  const cache = [];
  const evalAt = async i => {
    if (cache[i]) return cache[i];
    const fen = i < moves.length ? moves[i].before : moves[i - 1].after;
    const c = new Chess(fen);
    return cache[i] = c.isCheckmate() ? { mate: -0, cp: 0, pv: [] }
      : c.isDraw() || c.isStalemate() ? { mate: null, cp: 0, pv: [] }
      : await engine.analyse(fen, depth);
  };

  const clocks = [...pgn.matchAll(/\[%clk\s+(\d+):(\d+):([\d.]+)\]/g)].map(m => m[1] * 3600 + m[2] * 60 + +m[3]);
  const tc = h.TimeControl || "";
  const base = tc.includes("/") ? null : parseInt(tc) || null;
  const url = h.Link || h.Site || "";
  const date = (h.UTCDate || h.Date || "").replaceAll(".", "-");
  let myMoves = 0, bestWp = 0;
  const mistakes = [];

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (m.color !== me) continue;
    myMoves++;
    const before = await evalAt(i);
    const next = await evalAt(i + 1);
    const mates = new Chess(m.after).isCheckmate();
    const after = mates ? { mate: 1, cp: 0 } : { mate: next.mate == null ? null : -next.mate, cp: -next.cp };
    const wb = winp(before), drop = wb - (mates ? 1 : winp(after));
    bestWp = Math.max(bestWp, wb);
    const bestU = before.pv[0];
    if (drop < .10 || !bestU || uci(m) === bestU) continue;
    const best = findMove(m.before, bestU);
    if (!best) continue;
    const reply = next.pv[0] ? findMove(m.after, next.pv[0]) : null;
    const [cat, why] = classify(m, best, reply, before, after);
    mistakes.push({
      fen: m.before, played: uci(m), playedSan: m.san, best: bestU, bestSan: best.san,
      level: drop >= .30 ? "嚴重失誤" : drop >= .20 ? "失誤" : "小失誤",
      drop: +drop.toFixed(3), wb: +wb.toFixed(3), cat, why, phase: phaseOf(m.before),
      move: +m.before.split(" ")[5], clock: clockBucket(i >= 2 ? clocks[i - 2] : base, clocks.length ? base : null),
      last: i ? uci(moves[i - 1]) : null,
    });
  }
  const res = h.Result;
  const result = res === "1/2-1/2" ? "和" : res === (me === "w" ? "1-0" : "0-1") ? "勝" : res === "1-0" || res === "0-1" ? "負" : "?";
  return { url, date, color: me === "w" ? "白" : "黑", result, tclass, opening: openingName(h),
    opp: (me === "w" ? h.Black : h.White) || "?", moves: myMoves, hadWin: bestWp >= .8, mistakes };
}
