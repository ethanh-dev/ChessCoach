// 棋盤判斷、失誤分類、整盤分析
import { Chess } from "./chess.js";

export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export const NAME = { p: "兵", n: "馬", b: "象", r: "車", q: "后", k: "王" };
export const uci = m => m.from + m.to + (m.promotion || "");
export const winp = s => s.mate != null ? (s.mate > 0 ? 1 : 0)
  : 1 / (1 + Math.exp(-0.00368208 * Math.max(-2000, Math.min(2000, s.cp))));

/** 失誤類型：[名稱, 下次怎麼避免]。m: 開頭是你錯過的，a: 開頭是你讓對手得到的 */
export const CAT = {
  into: ["把子走到會被吃的地方", "放手前看一眼目的格：誰盯著它？誰保護它？"],
  left: ["沒顧到被攻擊的子", "對手走完先問：他現在威脅我哪一顆子？"],
  "a:mate": ["讓對手有將死機會", "走之前，先看對手所有能將軍的走法。"],
  "a:backrank": ["底線被將死", "王前三兵都沒動時，替王留一個透氣格。"],
  "a:fork": ["被一子雙攻", "看對手的馬、兵和后下一步能同時碰到哪兩顆子。"],
  "a:pin": ["被牽制", "避免把子和王或后排在同一條線上。"],
  "a:skewer": ["被串打", "王和后別跟後面的子排在同一條開放線上。"],
  "a:discovered": ["被閃擊", "留意對手哪顆子一走開，後面的車象后就會打到你。"],
  "a:trapped": ["子被困住", "深入敵陣前，先確認有退路。"],
  "a:promotion": ["讓對手升變", "殘局先算對手的通路兵還差幾步。"],
  "a:combo": ["被連續戰術得子", "對手有連續將軍或吃子時，要算到整串結束。"],
  "m:mate": ["錯過將死", "優勢時，每一步先掃過所有將軍。"],
  "m:backrank": ["錯過底線將死", "對手的王被自己的兵擋住時，找車或后殺進底線的路。"],
  "m:hang": ["漏吃可以賺的子", "每一步先掃過所有能吃的子。"],
  "m:fork": ["錯過雙攻", "找一步能同時威脅兩顆子的走法，尤其是馬。"],
  "m:pin": ["錯過牽制", "看對手的子有沒有和王排在同一條線上。"],
  "m:skewer": ["錯過串打", "看對手的王或后後面有沒有別的子。"],
  "m:discovered": ["錯過閃擊", "看你哪顆子走開，能打開後面車象后的路線。"],
  "m:trapped": ["錯過困子", "找對手沒有退路的子，再去攻擊它。"],
  "m:promotion": ["錯過升變", "有通路兵時，先算能不能直接衝到底。"],
  "m:combo": ["錯過連續戰術", "依序算將軍、吃子、威脅，多算一個回合。"],
  stale: ["贏棋走成逼和", "大優時，走之前先確認對手的王還有路可走，或還有別的子能動。"],
  open: ["開局老毛病", "這個局面你常遇到，把正解記起來就能直接用。"],
  other: ["局面判斷失誤", "走之前先比較兩三個走法，想想對手對每一步最強的回應。"],
};

/** 依序走完 ucis，回傳每一步；遇到不合法就停 */
export function replay(fen, ucis) {
  const c = new Chess(fen), out = [];
  for (const u of ucis) {
    try { out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })); } catch { break; }
  }
  return out;
}

/** 輪到走的一方在 sq 上一路換子，最多淨賺幾分 */
export function exchange(fen, sq) {
  const c = new Chess(fen), foe = c.get(sq);
  if (!(foe && foe.color !== c.turn() && c.attackers(sq, c.turn()).length)) return 0;
  const caps = c.moves({ verbose: true }).filter(m => m.to === sq && m.captured);
  if (!caps.length) return 0;
  const m = caps.reduce((a, b) => VALUE[b.piece] < VALUE[a.piece] ? b : a);
  return Math.max(0, VALUE[m.captured] - exchange(m.after, sq));
}
const pieces = c => c.board().flat().filter(Boolean);
const gainOf = m => (m.captured ? VALUE[m.captured] : 0) + (m.promotion ? VALUE[m.promotion] - 1 : 0);

/** 一條變化裡先走方淨賺幾分（只在對手回應後結算，避免停在換子中途） */
function netGain(moves) {
  let net = 0, settled = 0;
  moves.forEach((m, i) => { net += i % 2 ? -gainOf(m) : gainOf(m); if (i % 2) settled = net; });
  const last = moves.at(-1);
  if (moves.length % 2) settled = net - (last.captured ? exchange(last.after, last.to) : 0);
  return settled;
}

/** 「a、b和c」 */
const listOf = xs => xs.length > 1 ? xs.slice(0, -1).join("、") + "和" + xs.at(-1) : xs[0];
const bare = s => s.replace(/[+#]/g, "");
const THEME = {
  hang: (m, x) => `${m.san} 可以吃掉${x}`,
  fork: (m, x) => `${m.san} 同時威脅${x}`,
  pin: (m, x) => `${m.san} 之後，${x}被釘在王前面動不了`,
  skewer: (m, x) => `${m.san} 逼${x}讓開，再吃後面的子`,
  discovered: (m, x) => `${m.san} 一走開，後面的子就打到${x}`,
  trapped: (m, x) => `${m.san} 之後，${x}沒有安全的退路`,
  promotion: m => `有一個兵可以走到底升變，從 ${m.san} 開始`,
  combo: m => `從 ${m.san} 開始有一串連續戰術可以得子`,
};

/** 找出先走方在這條變化裡用到的戰術 */
function themes(moves, span = 5, words) {
  const found = [];
  // 戰術要等幾步才出現時，把前面那步也講出來，免得跟眼前的棋盤對不起來
  const add = (k, m, x) => { if (found.some(f => f.k === k)) return; const at = moves.indexOf(m), t = words?.[k] ? words[k](x) : THEME[k](m, x); found.push({ k, at, text: at > 0 && !words ? `先 ${moves[0].san}，${at > 2 ? "幾步後" : "之後"} ${t.replace(" 之後，", "，")}` : t }); };
  if (!moves.length) return found;
  const first = moves[0], pov = first.color, foe = pov === "w" ? "b" : "w";
  if (first.captured && VALUE[first.captured] - exchange(first.after, first.to) >= (first.captured === "p" ? 1 : 2))
    add("hang", first, first.flags.includes("e") ? "過路兵" : NAME[first.captured] + first.to);

  for (let i = 0; i < Math.min(moves.length, span); i += 2) {
    const m = moves[i], reply = moves[i + 1], follow = moves[i + 2];
    const before = new Chess(m.before), after = new Chess(m.after), foes = pieces(after).filter(p => p.color === foe);
    const king = foes.find(p => p.type === "k").square;
    const loose = p => p.type !== "p" && !after.attackers(p.square, foe).length;

    if (m.piece !== "k" && exchange(m.after, m.to) === 0) {
      const hit = foes.filter(p => after.attackers(p.square, pov).includes(m.to) && (p.type === "k" || VALUE[p.type] > VALUE[m.piece] || loose(p)));
      if (hit.length >= 2) add("fork", m, listOf(hit.map(p => NAME[p.type] + p.square)));
    }
    if (follow?.captured && follow.captured !== "p" && follow.from === m.to && "brq".includes(m.piece)
      && after.attackers(reply.from, pov).includes(m.to) && !after.attackers(follow.to, pov).includes(m.to))
      add("skewer", m, NAME[reply.piece] + reply.from);

    for (const p of foes) {
      if (p.type === "k") continue;
      const taken = moves.slice(i + 2).some((x, j) => j % 2 === 0 && x.to === p.square && x.captured);
      if (!taken || p.type === "p") continue;
      const sliders = after.attackers(p.square, pov).filter(s => "brq".includes(after.get(s).type) && !after.attackers(king, pov).includes(s));  // 已經直接將軍的不算牽制
      if (sliders.length) {
        const open = new Chess(m.after); open.remove(p.square);
        if (open.attackers(king, pov).some(s => sliders.includes(s))) add("pin", m, NAME[p.type] + p.square);
      }
      if (after.isAttacked(p.square, pov) && !after.inCheck()) {
        const exits = after.moves({ square: p.square, verbose: true });
        if (exits.every(x => exchange(x.after, x.to) > (x.captured ? VALUE[x.captured] : 0))) add("trapped", m, NAME[p.type] + p.square);
      }
    }
    if (!/^O-O/.test(m.san)) for (const p of foes) {
      const opened = after.attackers(p.square, pov).find(s => s !== m.to && "brq".includes(after.get(s).type) && !before.attackers(p.square, pov).includes(s));
      if (opened && before.get(p.square)?.type === p.type && (p.type === "k" || VALUE[p.type] > VALUE[after.get(opened).type] || loose(p)))
        add("discovered", m, NAME[p.type] + p.square);
    }
    if (m.promotion) add("promotion", first);
  }
  return found;
}

/** 換另一方走，用來看「如果再走一步會怎樣」 */
export const passTurn = fen => { const f = fen.split(" "); f[1] = f[1] === "w" ? "b" : "w"; f[3] = "-"; return f.join(" "); };
const at = p => `${p.square} 的${NAME[p.type]}`;
const TRICK = {
  fork: x => `雙攻，同時打到${x}`, pin: x => `牽制，${x}被釘住動不了`, skewer: x => `串打，${x}一讓開就吃後面的子`,
  discovered: x => `閃擊，後面的子露出來打到${x}`, trapped: x => `困子，${x}沒有安全的地方可以去`,
};
/** 用一兩句話說明 moves[i] 這一步在做什麼，只說棋盤上看得到、算得出來的事。
 *  best：true 是引擎首選，"ok" 是還不錯的走法。moves[i] 之後要放引擎的後續，不要放實戰，才不會拿對手的爛棋當依據 */
export function describe(moves, i, best) {
  const m = moves[i], prev = moves[i - 1], me = m.color, foe = me === "w" ? "b" : "w", P = NAME[m.piece], home = me === "w" ? "1" : "8", up = me === "w" ? 1 : -1;
  const before = new Chess(m.before), after = new Chess(m.after), out = [], say = t => { if (t && out.length < 2) out.push(t); };
  const mine = pieces(after).filter(p => p.color === me), foes = pieces(after).filter(p => p.color === foe), king = mine.find(p => p.type === "k").square, target = foes.find(p => p.type === "k").square;
  const pawn = (f, r, c) => { const p = f >= 97 && f <= 104 && r >= 1 && r <= 8 && after.get(String.fromCharCode(f) + r); return p && p.type === "p" && p.color === c; };
  const file = m.to.charCodeAt(0), rank = +m.to[1], rel = me === "w" ? rank : 9 - rank, near = (a, b) => Math.abs(a.charCodeAt(0) - b.charCodeAt(0));
  const checkers = after.attackers(target, me), check = checkers.length > 0, was = before.inCheck();
  if (after.isCheckmate()) return m.piece === "n" && checkers.length === 1 && [...after.moves({ verbose: true })].length === 0 && ring(target).every(s => after.get(s)?.color === foe) ? "悶殺，王被自己的子圍住，將死。" : `${"rq".includes(m.promotion || m.piece) && target[1] === (me === "w" ? "8" : "1") && m.to[1] === target[1] ? "底線將死" : "將死"}，棋局結束。`;
  if (after.isStalemate()) return "對方沒有合法走法，變成逼和。";
  const risk = exchange(m.after, m.to), later = moves.slice(i, i + 7), repaid = best === true && later.length > 2 && netGain(later) >= 0;
  const kill = !check && !was && !new Chess(m.before).moves().some(s => s.endsWith("#")) ? mateNext(m) : "";
  if (/^O-O/.test(m.san)) say("王車易位，王比較安全，車也出動了");
  if (m.promotion) say(`兵走到底，升變成${NAME[m.promotion]}`);
  if (m.captured) {
    const x = NAME[m.captured], net = VALUE[m.captured] - risk;
    if (m.flags.includes("e")) say("吃過路兵");
    else if (prev?.captured && prev.to === m.to) say(`把${x}吃回來`);
    else if (!after.attackers(m.to, foe).length) say(`吃掉沒人保護的${x}`);
    else if (net > 0) say(risk ? `吃掉${x}，就算被吃回去也有賺` : `吃掉${x}，對方吃回來也占不到便宜`);
    else if (net === 0) say(`用${P}換${x}，對方可以吃回來`);
    else say(repaid ? `棄${P}吃${x}，後面討得回來` : best === true ? `棄${P}吃${x}，這裡沒有更好的走法` : best ? `用${P}吃${x}，不怕被吃回去` : `用${P}吃${x}，但會被吃回去`);
  }
  if (kill) say(`威脅下一步 ${kill} 將死`);
  else if (!was) { const old = new Chess(passTurn(m.before)).moves().find(s => s.endsWith("#")); if (old && !after.moves().some(s => s.endsWith("#"))) say(`擋住對方 ${bare(old)} 將死的威脅`); }
  if (was && !/^O-O/.test(m.san)) say(m.captured ? "同時解除將軍" : m.piece === "k" ? "王躲開將軍" : `用${P}擋住將軍`);
  if (check) say(checkers.length > 1 ? "雙將，王一定要走" : out.length ? "同時將軍" : "將軍，對方必須先應付");
  const cut = m.captured && best ? removal(moves.slice(i, i + 3)) : null;
  if (cut) say(`除去防守者，接著可以 ${cut.san}`);
  const trick = themes(moves.slice(i, i + 5), 1, TRICK).filter(t => TRICK[t.k]);
  if (trick.length) say(trick[0].text);
  // 馬的好位置
  if (m.piece === "n" && !risk && [file - 1, file + 1].some(f => pawn(f, rank - up, me))) {
    const chased = [file - 1, file + 1].some(f => { for (let r = rank + up; r >= 1 && r <= 8; r += up) if (pawn(f, r, foe)) return true; return false; });
    if (m.to === (me === "w" ? "e5" : "e4") && pawn(100, rank - up, me) && "gh".includes(target[0]) && +m.before.split(" ")[5] <= 25) say("皮爾斯伯里馬，有兵保護，瞄準對方的王翼");
    else if (!chased && rel >= 4 && rel <= 6) say("馬佔住前哨站，對方沒有兵能趕走它");
  }
  if (!was) {
    // 原本會被吃、走完就安全的子
    const foeTurn = passTurn(m.before), hung = pieces(before).filter(p => p.color === me && p.type !== "k" && p.type !== "p" && exchange(foeTurn, p.square) > 0).sort((a, b) => VALUE[b.type] - VALUE[a.type]);
    const self = hung.find(p => p.square === m.from), other = hung.find(p => p.square !== m.from && after.get(p.square)?.color === me && exchange(m.after, p.square) === 0);
    if (self && !risk && !m.captured) say(`把被攻擊的${P}移到安全的地方`);
    else if (other && !check) say(`顧好 ${at(other)}`);
  }
  if (!check && !trick.length && !risk) {
    const again = passTurn(m.after), old = p => { const o = before.get(p.square); return o?.color === foe && !was && exchange(m.before, p.square) > 0; };
    const hit = foes.filter(p => p.type !== "k" && !old(p)).map(p => [p, exchange(again, p.square)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])[0];
    if (hit) say(`威脅吃掉 ${at(hit[0])}`);
  }
  if (!out.length) {
    const on = f => pieces(after).filter(p => p.type === "p" && p.square[0] === f), num = +m.before.split(" ")[5];
    const mid = s => Math.max(Math.abs(s.charCodeAt(0) - 100.5), Math.abs(s[1] - 4.5));
    const free = m.piece === "p" && !after.moves({ verbose: true }).some(x => x.flags.includes("e") && x.to[0] === m.to[0]) && !foes.some(p => p.type === "p" && near(p.square, m.to) <= 1 && (p.square[1] - rank) * up > 0);
    const guard = mine.find(p => p.square !== m.to && p.type !== "k" && after.attackers(p.square, foe).length && after.attackers(p.square, me).includes(m.to) && !before.attackers(p.square, me).includes(m.from));
    // 值得對準的：比自己大或一樣大的子、沒人保護的子、王旁邊的兵。有人保護的兵吃了划不來，不算
    const lord = foes.find(p => p.type === "k"), worthy = p => p.type === "p" ? m.piece === "p" || !after.attackers(p.square, foe).length || ring(lord.square).includes(p.square) : VALUE[p.type] >= VALUE[m.piece] || !after.attackers(p.square, foe).length;
    const aim = foes.filter(p => p.type !== "k" && after.attackers(p.square, me).includes(m.to) && !before.attackers(p.square, me).includes(m.from) && worthy(p)).sort((a, b) => VALUE[b.type] - VALUE[a.type])[0];
    const center = m.piece === "n" ? ["d5", "e5", "d4", "e4"].filter(q => after.attackers(q, me).includes(m.to)).sort((a, b) => (b[1] - a[1]) * up) : [];
    const kin = t => mine.find(p => p.type === t && p.square !== m.to && after.attackers(p.square, me).includes(m.to));
    const bishops = c => pieces(c).filter(p => p.type === "b" && p.color === me && p.square[1] === home).reduce((n, p) => n + ["e", "d", "b", "g", "a", "h", "f", "c"].flatMap(f => [2, 3, 4, 5, 6, 7].map(r => f + r)).filter(s => !(c.get(s)?.color === me) && c.attackers(s, me).includes(p.square)).length, 0);
    if (risk) say(repaid ? `${P}放在會被吃的格子，但後面討得回來` : best === true ? `${P}走到 ${m.to}，這裡沒有更好的走法` : best ? `${P}走到 ${m.to}，不怕對方吃` : `${P}走到 ${m.to}，對方可以吃`);
    else if (free) say("推進通路兵，離升變更近");
    else if (m.piece === "p" && /^[de][45]$/.test(m.to)) say("用兵佔住中心");
    else if (m.piece === "p" && num > 5 && phaseOf(m.before) !== "殘局" && king[1] === home && near(king, m.to) <= 1 && m.from[1] === (me === "w" ? "2" : "7") && /^[abgh]/.test(king)) say("替王留一個透氣格");
    else if (m.piece === "b" && /^[bg]/.test(m.to) && rel === 2 && m.from[1] === home) say("側翼出象，控制長斜線");
    else if ("nb".includes(m.piece) && m.from[1] === home && num <= 15) { say(`出動${P}`); if (aim) say(`對準 ${at(aim)}`); else if (center.length) say(`控制中心的 ${center.join(" 和 ")}`); }
    else if (m.piece === "r" && kin("r") && kin("r").square[0] === m.to[0]) say("雙車疊線，力量加倍");
    else if (m.piece === "r" && rel === 7 && foes.some(p => p.type === "p" && p.square[1] === m.to[1])) say("車攻進第七橫線");
    else if (m.piece === "r" && m.from[0] !== m.to[0] && !on(m.to[0]).length) say("車佔住開放線");
    else if (m.piece === "r" && m.from[0] !== m.to[0] && !on(m.to[0]).some(p => p.color === me)) say("車佔住半開放線，盯著對方的兵");
    else if ("qb".includes(m.piece) && kin(m.piece === "q" ? "b" : "q") && kin(m.piece === "q" ? "b" : "q").square[1] !== home && rel > 1 && near(kin(m.piece === "q" ? "b" : "q").square, m.to) > 0 && Math.abs(kin(m.piece === "q" ? "b" : "q").square[1] - m.to[1]) > 0) say("后象同線，力量集中在這條斜線");
    else if (m.piece === "k" && phaseOf(m.before) === "殘局" && mid(m.to) < mid(m.from)) say("殘局讓王走向中間幫忙");
    else if (guard) say(`多一個子保護 ${at(guard)}`);
    else if (aim) say(`對準 ${at(aim)}`);
    else if (m.piece === "p" && num <= 15 && bishops(after) > bishops(before)) say("替象打開出路");
    else if ("nq".includes(m.piece) && mid(m.to) < mid(m.from)) say(`${P}走到更中間的位置，控制更多格子`);
    else if (m.piece === "p") say(`${P}往前一格，擴大空間`.replace("一格", Math.abs(m.to[1] - m.from[1]) > 1 ? "兩格" : "一格"));
    else say(`${P}走到 ${m.to}`);
  }
  return out.join("，") + "。";
}
const ring = s => { const o = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) { const f = s.charCodeAt(0) + x, r = +s[1] + y; if ((x || y) && f >= 97 && f <= 104 && r >= 1 && r <= 8) o.push(String.fromCharCode(f) + r); } return o; };
/** m 走完時 me 這方多幾分子力（兵 1、馬象 3、車 5、后 9），正要被吃回去的先扣掉 */
export function balance(m, me) {
  const sum = pieces(new Chess(m.after)).reduce((n, p) => n + (p.type === "k" ? 0 : VALUE[p.type] * (p.color === me ? 1 : -1)), 0);
  return sum - (m.captured ? exchange(m.after, m.to) * (m.color === me ? 1 : -1) : 0);
}

/** 先吃掉保護者，再吃原本吃不下的子。引擎沒有馬上去吃時，直接看棋盤上能不能吃 */
export function removal(moves) {
  const [a, b, c] = moves; if (!a?.captured || !b || VALUE[a.captured] - exchange(a.after, a.to) > 1) return null;  // 吃到大子時，重點就不是防守者
  const was = new Chess(a.before), foe = a.color === "w" ? "b" : "w", now = new Chess(b.after); if (now.inCheck()) return null;
  const hit = pieces(was).filter(p => p.color === foe && p.type !== "k" && p.square !== a.to && was.attackers(p.square, foe).includes(a.to) && now.get(p.square)?.type === p.type && exchange(a.before, p.square) === 0 && exchange(b.after, p.square) > 0)
    .sort((x, y) => (y.square === c?.to) - (x.square === c?.to) || VALUE[y.type] - VALUE[x.type])[0]; if (!hit) return null;
  const take = now.moves({ verbose: true }).filter(m => m.to === hit.square && m.captured).sort((x, y) => (y.san === c?.san) - (x.san === c?.san) || VALUE[x.piece] - VALUE[y.piece])[0];
  return { text: `先用 ${a.san} 除掉保護 ${hit.square} ${NAME[hit.type]}的${NAME[a.captured]}，再 ${take.san} 吃掉它`, san: take.san };
}
const isBackRank = moves => {
  const m = moves.at(-1);
  if (!m || !new Chess(m.after).isCheckmate() || !"rq".includes(m.promotion || m.piece)) return false;
  const rank = m.color === "w" ? "8" : "1";
  const king = pieces(new Chess(m.after)).find(p => p.type === "k" && p.color !== m.color).square;
  // 王前至少兩格被自己的子擋住，才是底線的問題
  const front = pieces(new Chess(m.after)).filter(p => p.color !== m.color && p.square[1] === (m.color === "w" ? "7" : "2") && Math.abs(p.square.charCodeAt(0) - king.charCodeAt(0)) <= 1).length;
  return king[1] === rank && m.to[1] === rank && front >= 2;
};
/** 走完這步，下一步就有將死（對方不理會的話） */
export function mateNext(m) {
  const c = new Chess(m.after); if (c.isGameOver() || c.inCheck()) return "";
  const x = new Chess(passTurn(m.after)).moves().find(s => s.endsWith("#")); return x ? bare(x) : "";
}
/** 吃完之後，對方不管怎麼吃回來都會被一步將死 */
function poison(m) {
  if (!m?.captured) return "";
  const back = new Chess(m.after).moves({ verbose: true }).filter(x => x.to === m.to && x.captured); if (!back.length) return "";
  const kills = back.map(x => new Chess(x.after).moves().find(s => s.endsWith("#"))); return kills.every(Boolean) ? bare(kills[0]) : "";
}
/** 沒有丟子也沒有戰術時，說得出來的壞處 */
function drawback(m, ref, lost) {
  const c = new Chess(m.before), right = c.getCastlingRights(m.color);
  if (m.piece === "k" && !/^O-O/.test(m.san) && (right.k || right.q) && !c.inCheck()) return "王動過就不能再易位了。";
  const x = ref[0]; if (!x) return "這步沒有馬上丟子，但局面變差。";
  const kill = mateNext(x); if (kill) return `對手接著走 ${x.san}，威脅下一步 ${kill} 將死。`;
  const t = describe([m, ...ref], 1, true);
  return /威脅|雙攻|牽制|串打|閃擊|困子|將軍|吃掉|除去/.test(t) ? `對手接著走 ${x.san}：${t}` : lost >= 1 ? `對手接著走 ${x.san}，你之後會丟子。` : "這步沒有馬上丟子，但局面變差。";
}

export const isStale = fen => new Chess(fen).isStalemate();

/** before / after 都是玩家視角的分數；pv 從失誤前開始，ref 從失誤後（對手）開始；prev 是對手的上一步 */
export function classify(played, before, after, pv, ref, prev) {
  const tags = [], why = {};
  const add = (k, t, first) => { if (!tags.includes(k)) { tags[first ? "unshift" : "push"](k); why[k] = t; } };
  const front = k => { const i = tags.indexOf(k); if (i > 0) tags.unshift(tags.splice(i, 1)[0]); };
  const best = pv[0], reply = ref[0], worth = m => VALUE[m.captured] - exchange(m.after, m.to);
  if (isStale(played.after)) return { cats: ["stale"], why: "這步之後對手無路可走，變成和棋。" };
  const num = n => n < 50 ? `${n} 步` : "", foe = t => `對手${/^[A-Za-z]/.test(t) ? " " : ""}${t}。`;
  if (after.mate < 0 && !(before.mate < 0)) add(isBackRank(ref) ? "a:backrank" : "a:mate", !reply ? "對手有強制的將死。" : after.mate === -1 ? `對手下一步 ${bare(reply.san)} 就是將死。` : `對手從 ${reply.san} 開始，有強制的 ${num(-after.mate)}將死。`);
  if (before.mate > 0 && !(after.mate > 0)) add(isBackRank(pv) ? "m:backrank" : "m:mate", before.mate === 1 ? `漏掉一步將死：${bare(best.san)}。` : `漏掉強制的 ${num(before.mate)}將死，從 ${best.san} 開始。`);

  // 對手剛吃過來，該吃回去卻沒吃
  const win = netGain(pv), back = prev?.captured && best.captured && best.to === prev.to && played.to !== prev.to && win >= 1;
  if (back) add("m:hang", `對手剛在 ${prev.to} 吃掉你的${NAME[prev.captured]}，${best.san} 就能吃回來。`);
  // 你這步剛吃到的子要扣掉，否則正常換子會被當成送子
  const got = gainOf(played), lost = netGain(ref) - got;
  if (lost >= 1) {
    for (const t of themes(ref)) {
      if (t.k === "hang") {
        const what = NAME[reply.captured] + reply.to;
        if (reply.to === played.to) add("into", `${what}走過去會被 ${reply.san} 吃掉，划不來。`);
        // 走正解一樣會被吃的子，不是這步的問題
        else if (pv[1]?.captured && pv[1].to === reply.to) { if (pv[2]?.captured && pv[2].to === reply.to && ref[1]?.to !== reply.to) add("left", `對手 ${reply.san} 之後你吃不回來。先走 ${best.san}，就能用 ${pv[2].san} 吃回來。`); else if (pv[2]?.captured && gainOf(pv[2]) >= 2) add("m:hang", `${pv[1].san} 躲不掉，但先走 ${best.san}，之後就能 ${pv[2].san} 把${NAME[pv[2].captured]}吃回來。`); }
        else add("left", played.piece === "k" && /[+]/.test(reply.san) ? `王走到 ${played.to}，讓對手 ${reply.san} 吃掉${NAME[reply.captured]}的同時還將軍。` : `${what}沒有顧好，對手可以 ${reply.san}。`);
      } else add("a:" + t.k, foe(t.text));
    }
    const trap = !tags.some(t => ["into", "left"].includes(t)) && poison(reply);
    if (trap) add("a:combo", `對手 ${reply.san} 吃掉${NAME[reply.captured]}，你不能吃回來，否則會被 ${trap} 將死。`);
    const cut = removal(ref); if (cut && !tags.length) add("a:combo", `對手${cut.text}。`);
    const next = lost >= 2 && reply && !tags.some(t => t !== "m:hang") && mateNext(reply);
    if (next) add("a:mate", `對手 ${reply.san} 威脅下一步 ${next} 將死，你只能丟子來擋。`);
    if (lost >= 2 && reply) add("a:combo", `對手${THEME.combo(reply)}。`);
    // 剛走的子放在會被白吃的格子，只是對手有更好的順序
    if ((!tags.length || tags[0] === "left" && reply.captured === "p") && ref.some((m, i) => i % 2 === 0 && m.to === played.to && m.captured) && exchange(played.after, played.to) - got >= 2) {
      const eat = new Chess(played.after).moves({ verbose: true }).filter(m => m.to === played.to && m.captured).sort((a, b) => VALUE[a.piece] - VALUE[b.piece])[0];
      if (eat) add("into", `${NAME[played.piece]}${played.to} 放在會被吃的格子，對手可以 ${eat.san}。`, true);
    }
  }
  if (win >= 1) {
    for (const t of themes(pv)) add("m:" + t.k, t.k === "hang" && played.captured && played.to === best.to ? `一樣是吃 ${best.to}，用${NAME[best.piece]}吃（${best.san}）比較好。` : `${t.text}。`);
    const trap = !tags.includes("m:hang") && poison(best); if (trap) add("m:combo", `${best.san} 可以吃掉${NAME[best.captured]}，對手吃回來會被 ${trap} 將死。`);
    const cut = removal(pv); if (cut && !tags.some(t => t.startsWith("m:"))) add("m:combo", `你${cut.text}。`);
    if (win >= 2) add("m:combo", `${THEME.combo(best)}。`);
  }
  // 只丟一兵但後面還有更大的戰術時，主因是戰術
  if (["left", "into"].includes(tags[0]) && reply?.captured === "p" && lost >= 3) { const t = tags.find(t => /^a:(fork|pin|skewer|discovered|trapped)$/.test(t)); if (t) front(t); }
  // 漏吃的比丟掉的大，主因是漏吃
  if (["left", "into"].includes(tags[0]) && tags.includes("m:hang") && best.captured && reply?.captured && worth(best) > worth(reply)) front("m:hang");
  if (!tags.length) add("other", drawback(played, ref, lost));
  if (tags.length > 1) for (const c of ["a:combo", "m:combo"]) { const i = tags.indexOf(c); if (i > 0) tags.splice(i, 1); }
  const miss = tags.find(t => t.startsWith("m:"));
  return { cats: tags.slice(0, 3), why: why[tags[0]], miss: miss ? why[miss] : "" };
}
/** 說明規則更新時，用存好的走法重新判斷一次，不用再跑引擎。改規則就把 RULES 加一 */
export const RULES = 3;
export function reclassify(m, prev) {
  const played = replay(m.fen, [m.played])[0], pv = replay(m.fen, m.pv); if (!played || !pv.length) return;
  const ref = replay(played.after, m.ref), n = l => { const i = l.findIndex(x => x.san.endsWith("#")); return i < 0 ? 99 : (i >> 1) + 1; };
  const { cats, why, miss } = classify(played, { mate: m.wb === 1 ? n(pv) : null }, { mate: m.wa === 0 ? -n(ref) : null }, pv, ref, prev);
  m.cats = cats; m.why = why; m.miss = miss;
}

/** 要連走幾步：後續是將軍、吃子或升變才繼續，已經明顯得子就停，最多 3 步 */
export function drillLine(pv, isMate) {
  if (!pv.length) return [];
  const line = [uci(pv[0])];
  let net = gainOf(pv[0]);
  for (let k = 2; k <= 4 && pv[k]; k += 2) {
    net -= gainOf(pv[k - 1]);
    const forcing = pv[k].captured || pv[k].promotion || /[+#]/.test(pv[k].san);
    if (!isMate && (!forcing || net >= 2)) break;
    line.push(uci(pv[k - 1]), uci(pv[k]));
    net += gainOf(pv[k]);
  }
  return line;
}

/** 複習判分：勝率接近首選，且沒有少賺太多。mine 是走完後對手視角 */
export function isGood(top, mine) {
  if (top.mate > 0) return mine.mate != null && mine.mate <= 0;
  if (mine.mate != null) return mine.mate <= 0;
  return winp(top) - (1 - winp(mine)) <= .05 && top.cp + mine.cp <= 120;
}

export function phaseOf(fen) {
  const [placement, , , , , num] = fen.split(" ");
  const heavy = [...placement.toLowerCase()].reduce((s, c) => s + ("nbrq".includes(c) ? VALUE[c] : 0), 0);
  return heavy <= 14 ? "殘局" : +num <= 12 ? "開局" : "中局";
}
export const PHASES = ["開局", "中局", "殘局"];
export const CLOCKS = ["剩 50% 以上", "剩 20–50%", "剩 20% 以下"];
export const SPENT = ["5 秒內", "5–15 秒", "15–45 秒", "45 秒以上"];
const clockBucket = r => CLOCKS[r >= .5 ? 0 : r >= .2 ? 1 : 2];
const spentBucket = s => SPENT[s < 5 ? 0 : s < 15 ? 1 : s < 45 ? 2 : 3];

export function openingName(h) {
  const slug = (h.ECOUrl || "").replace(/\/$/, "").split("/").pop();
  if (!slug) return (h.Opening || h.ECO || "未知開局").split(/[:,#]/)[0].replaceAll("'", "").trim().replace(/^\?$/, "未知開局");
  const words = [];
  for (const w of slug.split("-")) {
    if (/^\d|^\.\.\./.test(w)) break;
    words.push(w);
    if (/^(Game|Defense|Opening|Gambit|Attack|System)$/.test(w)) break;
  }
  return words.slice(0, 5).join(" ") || "未知開局";
}
const flip = s => ({ cp: -s.cp, mate: s.mate == null ? null : -s.mate, pv: s.pv });

/** 首選和次佳幾乎一樣好時，挑比較直接的那個：能白吃子的優先於安靜的調動。r 是 analyse(…, true) 的結果 */
export function plainer(fen, r) {
  const s = r.second; if (!s || r.mate != null || s.mate != null || !r.pv.length || !s.pv.length) return r;
  const near = x => 1 / (1 + Math.exp(-.9 * x / 100)); if (near(r.cp) - near(s.cp) > .02) return r;
  const gain = u => { const m = replay(fen, [u])[0]; return m?.captured ? VALUE[m.captured] - exchange(m.after, m.to) : 0; };
  return gain(s.pv[0]) >= 1 && gain(r.pv[0]) < 1 ? { ...s, cp: r.cp, second: { cp: r.cp, mate: r.mate, pv: r.pv } } : r;
}
/** 棋譜裡的計時：clk 是每一步走完的剩餘秒數，tc 是 [基本秒數, 每步加秒]。沒有計時就是空的 */
export function clocksOf(pgn, n) {
  const clk = [...pgn.matchAll(/\[%clk\s+(\d+):(\d+):([\d.]+)\]/g)].map(m => +(m[1] * 3600 + m[2] * 60 + +m[3]).toFixed(1)), tc = pgn.match(/\[TimeControl "(\d+)(?:\+(\d+))?"\]/);
  return clk.length === n ? { clk, tc: tc ? [+tc[1], +(tc[2] || 0)] : null } : { clk: [], tc: null };
}
/** 分析一盤；不是這位玩家的棋、變體或步數太少回傳 null */
export async function analyzeGame(engine, pgn, user, depth, tclass) {
  const game = new Chess(); game.loadPgn(pgn);
  const h = game.getHeaders(), moves = game.history({ verbose: true }), u = user.toLowerCase();
  const me = h.White?.toLowerCase() === u ? "w" : h.Black?.toLowerCase() === u ? "b" : null;
  if (!me || moves.length < 6 || (h.Variant && !/^(standard|chess)$/i.test(h.Variant))) return null;

  const evalFen = async (fen, d, two) => {
    const c = new Chess(fen);
    if (c.isCheckmate()) return { cp: 0, mate: -1, pv: [], over: true };
    if (c.isDraw()) return { cp: 0, mate: null, pv: [] };
    return engine.analyse(fen, d, two);
  };
  const fens = [...moves.map(m => m.before), moves.at(-1).after], evals = [];
  for (const f of fens) evals.push(await evalFen(f, depth));

  const clocks = [...pgn.matchAll(/\[%clk\s+(\d+):(\d+):([\d.]+)\]/g)].map(m => m[1] * 3600 + m[2] * 60 + +m[3]);
  const tc = (h.TimeControl || "").match(/^(\d+)(?:\+(\d+))?$/), base = tc && clocks.length === moves.length ? +tc[1] : null;
  const stats = { phase: {}, clock: {}, spent: {} };
  const bump = (o, k) => { if (k) o[k] = (o[k] || 0) + 1; };
  const mistakes = [];
  let myMoves = 0;

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (m.color !== me) continue;
    myMoves++;
    const phase = phaseOf(m.before), left = base ? (i >= 2 ? clocks[i - 2] : base) : null;
    const spentSec = base ? Math.max(0, left - clocks[i] + +(tc[2] || 0)) : null;
    const clock = base ? clockBucket(left / base) : null, spent = base ? spentBucket(spentSec) : null;
    bump(stats.phase, phase); bump(stats.clock, clock); bump(stats.spent, spent);
    if (winp(evals[i]) - winp(flip(evals[i + 1])) < .15 || uci(m) === evals[i].pv[0]) continue;

    // 深一點再算一次，剔除誤判
    const top = plainer(m.before, await evalFen(m.before, depth + 4, true)), next = await evalFen(m.after, depth + 4), after = flip(next);
    const drop = winp(top) - winp(after);
    if (drop < .12 || uci(m) === top.pv[0]) continue;
    const pv = replay(m.before, top.pv.slice(0, 9)), ref = replay(m.after, next.pv.slice(0, 8));
    if (!pv.length) continue;
    const { cats, why, miss } = classify(m, top, after, pv, ref, moves[i - 1]);
    mistakes.push({
      fen: m.before, ply: i, played: uci(m), playedSan: m.san, best: uci(pv[0]), bestSan: pv[0].san,
      pv: pv.map(uci), ref: ref.map(uci), line: drillLine(pv, top.mate > 0),
      level: drop >= .30 ? "嚴重失誤" : "失誤", drop: +drop.toFixed(3), wb: +winp(top).toFixed(3), wa: +winp(after).toFixed(3),
      cats, why, miss, phase, move: +m.before.split(" ")[5], clock, spent, spentSec: spentSec == null ? null : Math.round(spentSec),
      last: i ? uci(moves[i - 1]) : null,
    });
  }
  const wp = evals.map((e, i) => +(fens[i].split(" ")[1] === me ? winp(e) : 1 - winp(e)).toFixed(3));
  const res = h.Result;
  return {
    url: h.Link || h.Site || "", date: (h.UTCDate || h.Date || "").replaceAll(".", "-"), time: h.UTCTime || "",
    color: me === "w" ? "白" : "黑", me, tclass, opening: openingName(h), opp: (me === "w" ? h.Black : h.White) || "?",
    oppElo: +(me === "w" ? h.BlackElo : h.WhiteElo) || null, elo: +(me === "w" ? h.WhiteElo : h.BlackElo) || null,
    result: res === "1/2-1/2" ? "和" : res === (me === "w" ? "1-0" : "0-1") ? "勝" : /^(1-0|0-1)$/.test(res) ? "負" : "?",
    moves: myMoves, hadWin: Math.max(...wp.slice(0, -1)) >= .8, start: moves[0].before, uci: moves.map(uci), wp, bm: evals.map(e => e.pv[0] || ""), stats, mistakes, depth, rules: RULES, ...clocksOf(pgn, moves.length),
  };
}
