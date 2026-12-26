import fs from "fs"; import { Chess } from "./chess.js"; import { replay, winp, isGood, classify } from "./analysis.js"; import { SF } from "./sfp.mjs";
const [part, of] = process.argv.slice(2).map(Number), D = "/tmp/pz/r1/public/datos/problemas/", all = new Map();
for (const f of fs.readdirSync(D)) for (const x of JSON.parse(fs.readFileSync(D + f))) if (x.rating < 2100 && /^[a-h1-8qrbn]{4,5}$/.test(x.jugadas[0])) { const o = all.get(x.id); x.hp = f.startsWith("hanging") || o?.hp; all.set(x.id, x); }
const pri = x => x.hp ? 0 : x.temas.some(t => /^mate/.test(t)) ? 2 : 1, L = [...all.values()].sort((a, b) => pri(a) - pri(b) || (a.id < b.id ? -1 : 1)).filter((_, i) => i % of === part), sf = new SF(), out = fs.createWriteStream(`def-${part}.jsonl`), st = {}; const no = k => { st[k] = (st[k] || 0) + 1; };
const neg = s => ({ cp: -s.cp, mate: s.mate == null ? null : -s.mate, pv: s.pv });
const cap = {}; let n = 0; const t0 = Date.now();
for (const x of L) {
  if (++n % 500 === 0) console.log(part, n, L.length, Math.round((Date.now() - t0) / 1000) + "s", JSON.stringify(st));
  const band = x.rating < 1000 ? 0 : x.rating < 1500 ? 1 : 2; if (x.temas.some(t => /^mate/.test(t)) && (cap["m" + band] || 0) > 260) { no("full"); continue; }
  let c; try { c = new Chess(x.fen); } catch { no("fen"); continue; }
  if (c.moves().length < 8) { no("few"); continue; }
  const m = replay(x.fen, [x.jugadas[0]])[0]; if (!m) { no("move"); continue; }
  const goods = (r, bad) => r.filter((s, i) => i === 0 || isGood(r[0], neg(s))).map(s => s.pv[0]);
  let r = (await sf.go(x.fen, 7, 8)).filter(Boolean); if (!r[0] || r[0].mate != null || winp(r[0]) < .33) { no("lost"); continue; }
  if (goods(r).length >= 8) { no("easy"); continue; }
  r = (await sf.go(x.fen, 12, 8)).filter(Boolean); if (!r[0] || r[0].mate != null || winp(r[0]) < .35) { no("lost"); continue; }
  const good = goods(r); if (good.length > 6) { no("easy"); continue; }
  if (new Chess(m.after).isGameOver()) { no("over"); continue; }
  const a = (await sf.go(m.after, 13, 1))[0]; if (!a) { no("eng"); continue; } const after = neg(a);
  if (winp(r[0]) - winp(after) < .2) { no("small"); continue; }
  const k = classify(m, r[0], after, replay(x.fen, r[0].pv.slice(0, 9)), replay(m.after, a.pv.slice(0, 8)), null);
  if (!/^(into|left|a:)/.test(k.cats[0])) { no("type"); continue; }
  if (good.length > (/^(left|into)$/.test(k.cats[0]) ? Math.min(6, c.moves().length * .25) : 3)) { no("easy"); continue; }
  if (/mate|backrank/.test(k.cats[0])) cap["m" + band] = (cap["m" + band] || 0) + 1;
  no("ok"); out.write(JSON.stringify({ id: x.id, fen: x.fen, rating: x.rating, cat: k.cats[0], cats: k.cats, why: k.why, played: x.jugadas[0], san: m.san, ref: a.pv.slice(0, 6), pv: r[0].pv.slice(0, 7), good, wb: +winp(r[0]).toFixed(2), wa: +winp(after).toFixed(2), legal: c.moves().length, chk: c.inCheck() }) + "\n");
}
console.log("done", part, JSON.stringify(st)); sf.end(); out.end();
