import fs from "fs"; import { Chess } from "./chess.js"; import { replay, winp, isGood, classify, exchange, VALUE } from "./analysis.js"; import { inDanger } from "./bank.js"; import { SF } from "./sfp.mjs";
const [part, of] = process.argv.slice(2).map(Number), neg = s => ({ cp: -s.cp, mate: s.mate == null ? null : -s.mate, pv: s.pv }), uci = m => m.from + m.to + (m.promotion || "");
const rows = fs.readFileSync("/tmp/pz/g/t.csv", "utf8").split("\n").slice(1).map(l => l.split(",")).filter(r => r.length > 15).map(r => ({ id: r[0], w: +r[9], b: +r[11], mv: r[12].split(" ") })).filter((g, i) => g.mv.length > 24 && Math.min(g.w, g.b) < 1600);
const DONE = +process.argv[5] || 0;
const uniq = [...new Map(rows.map(g => [g.id, g])).values()].sort((a, b) => Math.min(a.w, a.b) - Math.min(b.w, b.b)).filter((_, i) => i % of === part);
const sf = new SF(), out = fs.createWriteStream(`game-${part}.jsonl`), st = {}, have = JSON.parse(process.argv[4] || '{}'), no = k => { st[k] = (st[k] || 0) + 1; }, t0 = Date.now(); let n = 0;
for (const g of uniq) {
  if (++n <= DONE) continue; if (n % 200 === 0) console.log(part, n, uniq.length, Math.round((Date.now() - t0) / 1000) + "s", g.w, g.b, JSON.stringify(st), JSON.stringify(have));
  const c = new Chess(); let took = 0, prev = null;
  for (let i = 0; i < g.mv.length && took < 3; i++) {
    let m; try { m = c.move(g.mv[i]); } catch { break; } const before = prev; prev = m; const R = m.color === "w" ? g.w : g.b; if (i < 8 || R > 1700) continue;
    const got = m.captured ? VALUE[m.captured] : 0, at = c.board().flat().filter(p => p && p.color === m.color && !"kp".includes(p.type) && exchange(m.after, p.square) - got >= 2).map(p => p.square); if (!at.length) continue;
    const kind = at.includes(m.to) ? "into" : inDanger(m.before).some(s => at.includes(s)) ? "left" : null; if (!kind) continue;
    const band = Math.floor(R / 100), key = kind + band; if ((have[key] || 0) >= 90) { no("full"); continue; }
    const legal = new Chess(m.before).moves().length; if (legal < 10) continue;
    const q = (await sf.go(m.before, 6, 1))[0]; if (!q || q.mate != null || winp(q) < .25) { no("lost0"); continue; }
    const r = (await sf.go(m.before, 12, 8)).filter(Boolean); if (!r[0] || r[0].mate != null || winp(r[0]) < .35 || winp(r[0]) > .985) { no("lost"); continue; }
    const good = r.filter((s, j) => j === 0 || isGood(r[0], neg(s))).map(s => s.pv[0]); if (good.length > 6 || good.length > legal * .25) { no("easy"); continue; }
    const a = (await sf.go(m.after, 13, 1))[0]; if (!a) continue; const after = neg(a); if (winp(r[0]) - winp(after) < .15) { no("small"); continue; }
    const k = classify(m, r[0], after, replay(m.before, r[0].pv.slice(0, 7)), replay(m.after, a.pv.slice(0, 6)), before);
    if (k.cats[0] !== kind) { no("type"); continue; }
    have[key] = (have[key] || 0) + 1; took++; no("ok");
    out.write(JSON.stringify({ id: "g" + g.id.slice(0, 6) + i, fen: m.before, rating: Math.round(R + [0, 120, 60, 0, -40, -80, -120][good.length]), cat: kind, played: uci(m), last: before ? uci(before) : null, ref: a.pv.slice(0, 6), pv: r[0].pv.slice(0, 7), good, wb: +winp(r[0]).toFixed(2), wa: +winp(after).toFixed(2) }) + "\n");
  }
}
console.log("done", part, JSON.stringify(st), JSON.stringify(have)); sf.end(); out.end();
