import fs from "fs"; import { replay, reclassify, VALUE, NAME } from "./analysis.js"; import { inDanger } from "./bank.js"; import { Chess } from "./chess.js";
const OUT = "/home/claude/chesscoach/bank/", D = "/tmp/pz/r1/public/datos/problemas/", all = new Map(); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
for (const f of fs.readdirSync(D)) for (const x of JSON.parse(fs.readFileSync(D + f))) all.set(x.id, x);
const bandOf = r => Math.floor(r / 100), pick = (list, per) => { const n = {}; return list.filter(x => (n[bandOf(x.rating)] = (n[bandOf(x.rating)] || 0) + 1) <= per); }, rep = [];
const save = (cat, lines) => { lines.sort((a, b) => a.rating - b.rating); fs.writeFileSync(OUT + cat.replace(":", "-") + ".txt", lines.map(x => x.line).join("\n") + "\n"); rep.push([cat, lines.length, [600, 800, 1000, 1200, 1400, 1700].map((lo, i, a) => lines.filter(x => x.rating >= lo && x.rating < (a[i + 1] || 9999)).length).join("/")]); };
// 防守題
const def = {}; for (const f of fs.readdirSync(".").filter(f => /^def-\d\.jsonl$/.test(f)).concat(fs.readdirSync(".").filter(f => /^game-/.test(f)), fs.readdirSync("v2").map(f => "v2/" + f), fs.readdirSync("v1").filter(f => /^def/.test(f)).map(f => "v1/" + f))) for (const l of fs.readFileSync(f, "utf8").split("\n")) { if (!l) continue; let x; try { x = JSON.parse(l); } catch { continue; } (def[x.cat] ||= new Map()).set(x.id, x); }
const why = {}, bad = k => { why[k] = (why[k] || 0) + 1; return false; };
const fine = x => { // 上線時看到的說明要跟類型一致；只丟一個兵的不收
  const p = { fen: x.fen, played: x.played, pv: x.pv, ref: x.ref, wb: x.wb, wa: x.wa, cats: [] }; reclassify(p); if (p.cats[0] !== x.cat) return bad(x.cat + " 說明不一致");
  const hit = replay(replay(x.fen, [x.played])[0].after, x.ref)[0]; if (/^(left|into)$/.test(x.cat) && (!hit?.captured || hit.captured === "p")) return bad(x.cat + " 只丟兵");
  return true; };
const danger = x => x.dg ??= inDanger(x.fen).length;
for (const [cat, m] of Object.entries(def)) save(cat, pick([...m.values()].filter(fine).sort((a, b) => a.good.length - b.good.length || (cat === 'left' ? danger(b) - danger(a) : 0)), 150).map(x => ({ rating: x.rating, line: [x.last === undefined ? "d" + x.id : x.id, x.rating, x.fen, x.pv.join(" "), x.good.slice(1).join(" "), x.played, x.ref.join(" "), x.wb, x.wa, x.last || ""].join("|") })));
// 進攻題
const has = (...t) => x => x.temas.some(k => t.includes(k)), mate = has("mate", "mateIn1", "mateIn2", "mateIn3", "mateIn4", "mateIn5"), back = has("backRankMate");
const WANT = { "m:hang": x => has("hangingPiece")(x) && !mate(x), "m:mate": x => has("mateIn1", "mateIn2", "mateIn3")(x) && !back(x), "m:backrank": back, "m:fork": x => has("fork")(x) && !mate(x), "m:pin": x => has("pin")(x) && !mate(x), "m:skewer": x => has("skewer")(x) && !mate(x), "m:discovered": x => has("discoveredAttack")(x) && !mate(x), "m:trapped": x => has("trappedPiece")(x) && !mate(x), "m:promotion": x => has("promotion")(x) && !mate(x), "m:combo": x => has("deflection", "attraction", "intermezzo", "xRayAttack")(x) && !mate(x) };
for (const [cat, ok] of Object.entries(WANT)) save(cat, pick([...all.values()].filter(ok), 80).filter(x => { const c = replay(x.fen, x.jugadas); return c.length === x.jugadas.length && c.length > 1; }).map(x => ({ rating: x.rating, line: [x.id, x.rating, x.fen, x.jugadas.join(" ")].join("|") })));
console.log(why, '沒顧到裡現在就被盯著的', [...def.left.values()].filter(danger).length, '/', def.left.size); console.table(rep); console.log(fs.readdirSync(OUT).reduce((s, f) => s + fs.statSync(OUT + f).size, 0) / 1e6, "MB");
