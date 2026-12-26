import { step, run, fit, gapFor, recall, G } from "./memory.js"; import { schedule } from "./extra.js";
let seed = 1; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
// 兩種「假的你」：一種照 FSRS 的公式忘記（每題難度不同），一種照 ACT-R 的公式忘記，跟 FSRS 完全無關
const people = { "忘得快（同公式）": { m: "f", k: .4 }, "一般（同公式）": { m: "f", k: 1 }, "記得久（同公式）": { m: "f", k: 2.5 }, "忘得快（ACT-R）": { m: "a", d: .5, tau: -1.1 }, "一般（ACT-R）": { m: "a", d: .4, tau: -1.3 }, "記得久（ACT-R）": { m: "a", d: .3, tau: -1.4 } };
/** 到期時的答對率高過目標就拉長，低於目標就縮短。30 次的「預設」墊底，紀錄少時幾乎不動 */
const pace = (L, want) => { const n = L.length, ok = L.filter(x => x[1]).length, used = n ? Math.exp(L.reduce((s, x) => s + Math.log(x[2]), 0) / (n + 0)) : 1, rate = Math.min(.985, Math.max(.4, (ok + 30 * want) / (n + 30))); return Math.min(2, Math.max(.5, used * (Math.log(want) / Math.log(rate)))); };
const DAYS = 180, PER = 2, CARDS = 200;
function live(who, algo, want, sd) {
  seed = sd; const cards = []; let reviews = 0, know = 0, kn = 0, k = 1, fitAt = 0;
  const p = (c, day) => who.m === "f" ? recall(day - c.last, c.true.s * who.k * c.z) : 1 / (1 + Math.exp((who.tau + c.b - Math.log(c.hist.reduce((s, [d]) => s + (day - d + .02) ** -who.d, 0))) / .35));
  for (let day = 0; day < DAYS; day++) {
    for (let j = 0; j < PER && cards.length < CARDS; j++) cards.push({ z: Math.exp(.5 * gauss()), b: .35 * gauss(), hist: [], due: day, card: null, st: null, true: null });
    if (algo === "adj") { const L = cards.flatMap(c => c.log || []).sort((a, b) => a[0] - b[0]).slice(-120); k = pace(L, want); }
    if (algo === "me" && day >= fitAt) { const f = fit(cards.filter(c => c.hist.length).map(c => c.hist)); k = f.k; fitAt = day + 7; for (const c of cards) if (c.hist.length) c.st = run(c.hist, k); }
    for (const c of cards) if (c.due <= day) {
      const first = !c.hist.length, ok = rnd() < (first ? .45 : p(c, day)), g = !ok ? 1 : (x => x < .15 ? 2 : x < .8 ? 3 : 4)(rnd()), how = ["", "again", "hard", "good", "easy"][g];
      reviews++; const t = first ? 0 : day - c.last; c.true = step(c.true, t, g, who.m === "f" ? who.k * c.z : 1); c.last = day; c.hist.push([day, g]);
      if (algo === "old" || algo === "adj") { if (!first && t >= 3) (c.log ||= []).push([day, ok, c.mk || 1]); c.card = schedule(c.card, how); if (!ok) c.card.iv = 1; c.mk = algo === "adj" && c.card.iv >= 2 ? k : 1; c.due = day + Math.max(1, Math.min(150, Math.round(c.card.iv * c.mk))); }
      else { c.st = step(c.st, t, g, k); c.due = day + (!ok ? 1 : Math.max(1, Math.min(120, Math.round(gapFor(c.st.s, k, want))))); }
      if (!ok) reviews++;  // 當天重考一次
    }
    if (day >= 30) for (const c of cards) if (c.hist.length) { know += c.last === day ? 1 : p(c, day); kn++; }
  }
  return { reviews, know: know / kn, k };
}
const avg = (who, a, w) => { const r = [1, 2, 3, 4, 5, 6, 7, 8].map(s => live(who, a, w, s * 977)); return { r: r.reduce((x, y) => x + y.reviews, 0) / 8, m: r.reduce((x, y) => x + y.know, 0) / 8, k: r.reduce((x, y) => x + y.k, 0) / 8 }; };
const early = {};
for (const [name, who] of Object.entries(people)) { const q = x => `${(x.m * 100).toFixed(1)}%/${Math.round(x.r)}題`; console.log(name.padEnd(10, "　"), "現在", q(avg(who, "old")), ...[.85, .88, .9].map(w => { const a = avg(who, "adj", w); return `｜目標${w} ${q(a)} 倍率${a.k.toFixed(2)}`; })); }
