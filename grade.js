// 每一步的評價與棋盤上的箭頭：只用棋盤和引擎算得出來的事實，畫面不在這裡
import { Chess } from "./chess.js";
import { VALUE, uci, exchange } from "./analysis.js";

const pieces = c => c.board().flat().filter(Boolean);
const pass = fen => { const f = fen.split(" "); f[1] = f[1] === "w" ? "b" : "w"; f[3] = "-"; return f.join(" "); };
const recapture = (m, prev) => !!(m.captured && prev?.captured && prev.to === m.to);

/** 棄子：走完之後，對方能白吃一顆馬象車后，而且代價比這步吃到的多 2 分以上 */
export function sacrifice(m) {
  const after = new Chess(m.after), before = new Chess(m.before); if (after.isGameOver()) return null;
  const got = m.captured ? VALUE[m.captured] : 0, free = !before.inCheck() && pass(m.before);
  let top = null;
  for (const p of pieces(after)) {
    if (p.color !== m.color || p.type === "k" || p.type === "p") continue;
    // 本來就快被吃掉的子不算棄子
    if (!before.inCheck() && exchange(free, p.square === m.to ? m.from : p.square) > 0 || p.square !== m.to && !free) continue;
    const lose = exchange(m.after, p.square) - got;
    if (lose >= 2 && (!top || lose > top.lose)) top = { square: p.square, type: p.type, lose };
  }
  return top;
}
/** 丟給對方的難題：威脅一步將死、雙攻，或棄子 */
export function trap(m, prev) {
  if (recapture(m, prev)) return "";
  const c = new Chess(m.after); if (c.isGameOver()) return "";
  if (!c.inCheck()) {
    const next = new Chess(pass(m.after)), was = new Chess(m.before);
    const mate = g => g.moves().some(s => s.endsWith("#"));
    if (!was.inCheck() && mate(next) && !mate(was)) return "mate";
  }
  if (m.piece !== "k" && exchange(m.after, m.to) === 0) {
    const hit = pieces(c).filter(p => p.color !== m.color && c.attackers(p.square, m.color).includes(m.to) && (p.type === "k" || VALUE[p.type] > VALUE[m.piece] || p.type !== "p" && !c.attackers(p.square, p.color).length));
    if (hit.length > 1) return "fork";
  }
  return sacrifice(m) ? "sac" : "";
}
const zone = w => w < .3 ? 0 : w < .7 ? 1 : 2;

/* 分級界線，照同一盤棋在 chess.com 的評價校正過 */
const SLIP = .06, MISS = .09, BLUNDER = .165;
/** 沒有其他線索時，只看虧多少 */
export const byLoss = loss => loss < .02 ? "good" : loss < SLIP ? "ok" : loss < MISS ? "slip" : loss < BLUNDER ? "miss" : "blunder";
/** m 這步的評價。loss：走棋方掉了多少勝率；wa：走完的勝率；alt：[最佳, 次佳] 的勝率；best：引擎首選那一步 */
export function grade({ m, prev, loss, wa, isBest, alt, best, inBook, bad, foeSlip, skipped }) {
  if (inBook && !bad && loss < BLUNDER) return "book";
  // 漏掉將死或白吃的大子：就算還是大優，也算錯過機會
  if (skipped && !isBest && !/#/.test(m.san)) return "lost";
  const near = isBest || loss < .02, win = /#/.test(m.san);
  if (near && !win && !recapture(m, prev)) {
    if (alt && wa >= .45 && alt[1] < .95 && alt[0] - alt[1] >= .03 && sacrifice(m)) return "brill";
    const gift = m.captured && m.captured !== "p" && VALUE[m.captured] - exchange(m.after, m.to) >= 3;  // 白吃的子誰都看得到
    if (alt && !gift && (alt[0] - alt[1] >= .2 || alt[0] - alt[1] >= .1 && zone(alt[0]) > zone(alt[1])) && alt[0] >= .3) return "great";
  }
  if (win || isBest) return "best";
  // 對方剛走錯，自己沒抓到機會，但也沒把局面走壞
  if ((bad || loss >= MISS) && wa >= .4 && (bad?.cats[0]?.startsWith("m:") || foeSlip && wa + loss >= .7)) return "lost";
  if (bad) return bad.level === "嚴重失誤" || /^a:(mate|backrank)$/.test(bad.cats[0]) || loss >= BLUNDER ? "blunder" : "miss";
  if (loss < .02) return "good";
  if (loss < MISS && wa > .05 && wa < .95 && trap(m, prev) && !(best && trap(best, prev) === trap(m, prev))) return "tricky";
  return loss < SLIP ? "ok" : loss < MISS ? "slip" : loss < BLUNDER ? "miss" : "blunder";
}

/** 說明裡提到的格子，畫成這顆子要去的方向 */
export function ideaArrows(m, text) {
  const after = new Chess(m.after), me = m.color, out = new Set(), t = text.replace(/<[^>]+>/g, "");
  const add = s => { if (s === m.to) return; const by = after.attackers(s, me); const from = by.includes(m.to) ? m.to : by.find(x => !new Chess(m.before).attackers(s, me).includes(x)); if (from) out.add(from + s); };
  for (const x of t.matchAll(/(?:([a-h][1-8]) 的[兵馬象車后王]|[兵馬象車后王]([a-h][1-8])|中心的 ([a-h][1-8])(?: 和 ([a-h][1-8]))?)/g)) for (const s of x.slice(1)) if (s) add(s);
  if (/占不到便宜|吃回去也有賺|討得回來/.test(t)) for (const col of ["w", "b"]) for (const s of after.attackers(m.to, col)) if (after.get(s).type !== "k") out.add(s + m.to);
  const next = t.match(/接著可以 ([A-Za-z0-9+#=-]+)/);
  if (next && !after.isGameOver() && !after.inCheck()) try { const n = new Chess(pass(m.after)).move(next[1]); out.add(uci(n)); } catch {}
  if (/打開出路/.test(t)) {
    const was = new Chess(m.before), all = [..."abcdefgh"].flatMap(f => [..."12345678"].map(r => f + r));
    for (const b of pieces(after).filter(p => p.type === "b" && p.color === me)) {
      const far = all.filter(s => after.get(s)?.color !== me && after.attackers(s, me).includes(b.square) && !was.attackers(s, me).includes(b.square)).sort((x, y) => Math.abs(y[1] - b.square[1]) - Math.abs(x[1] - b.square[1]))[0];
      if (far) { out.add(b.square + far); break; }
    }
  }
  return [...out].slice(0, 3);
}
/** 對手的反擊：主要那一步，加上同一格的其他攻守雙方 */
export function threatArrows(m, hit) {
  const c = new Chess(m.after), T = hit.to, side = [];
  if (hit.captured) for (const col of ["w", "b"]) for (const s of c.attackers(T, col)) if (s !== hit.from && c.get(s).type !== "k") side.push(s + T);
  return { main: uci(hit), side: side.length <= 3 ? side : [], hot: T };
}
