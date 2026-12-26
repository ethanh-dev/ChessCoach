// 弱點特訓的題庫：取自 lichess 公開題庫和公開對局（CC0），防守題先用引擎逐題核對過，一種失誤一個檔，用到才下載
import { replay, reclassify, exchange, passTurn } from "./analysis.js";
import { Chess } from "./chess.js";

/** 有題庫的失誤類型。a: 和 into、left 是防守題：站在快要走錯的那一方；m: 是進攻題 */
export const BANK = ["into", "left", "a:mate", "a:backrank", "a:fork", "a:pin", "a:skewer", "a:discovered", "a:promotion", "a:combo", "m:mate", "m:backrank", "m:hang", "m:fork", "m:pin", "m:skewer", "m:discovered", "m:trapped", "m:promotion", "m:combo"];
export const isGuard = c => !c.startsWith("m:");
const files = new Map();
/** 一種失誤的所有題目，每題先只留編號、難度和原始文字 */
export function loadBank(cat) {
  if (!files.has(cat)) files.set(cat, fetch(new URL(`./bank/${cat.replace(":", "-")}.txt`, import.meta.url)).then(r => { if (!r.ok) throw 0; return r.text(); }).then(t => t.trim().split("\n").map(raw => { const [id, rating] = raw.split("|", 2); return { id, rating: +rating, raw }; }))
    .catch(() => { files.delete(cat); throw new Error("題庫沒有載入，檢查網路後再試。"); }));
  return files.get(cat);
}
/** 變成可以做的一題 */
export function openPuzzle({ raw }, cat) {
  const [id, rating, fen, a, good, played, ref, wb, wa, last] = raw.split("|"), moves = a.split(" "), base = { ext: "lichess", id, rating: +rating, cats: [cat], why: "" };
  if (!isGuard(cat)) {
    const [first, ...pv] = moves, at = replay(fen, [first])[0].after;
    return { ...base, fen: at, last: first, pv, line: pv.slice(0, 5), best: pv[0], bestSan: replay(at, [pv[0]])[0].san, played: null, ref: [] };
  }
  const p = { ...base, fen, last: last || null, pv: moves, line: moves.slice(0, 1), best: moves[0], bestSan: replay(fen, [moves[0]])[0].san, good: good ? good.split(" ") : [], played, playedSan: replay(fen, [played])[0].san, ref: ref.split(" "), wb: +wb, wa: +wa };
  reclassify(p); p.cats = [cat, ...p.cats.filter(c => c !== cat)].slice(0, 3); return p;
}
/** 現在就被對手盯上、放著不管會虧的子（兵不算） */
export const inDanger = fen => { const c = new Chess(fen), me = c.turn(); if (c.inCheck()) return []; const t = passTurn(fen); return c.board().flat().filter(p => p && p.color === me && p.type !== "k" && p.type !== "p" && exchange(t, p.square) >= 2).map(p => p.square); };
