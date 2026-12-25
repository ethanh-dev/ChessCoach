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
  "m:backrank": ["錯過底線將死", "對手王前三兵沒動時，找車或后殺進底線的路。"],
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
  other: ["局面判斷失誤", "沒有立即得失子，屬於位置或計畫問題，看看正解的後續想法。"],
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
  const add = (k, m, x) => { if (!found.some(f => f.k === k)) found.push({ k, text: words?.[k] ? words[k](x) : THEME[k](m, x) }); };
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
      if (hit.length >= 2) add("fork", m, hit.map(p => NAME[p.type] + p.square).join("和"));
    }
    if (follow?.captured && follow.captured !== "p" && follow.from === m.to && "brq".includes(m.piece)
      && after.attackers(reply.from, pov).includes(m.to) && !after.attackers(follow.to, pov).includes(m.to))
      add("skewer", m, NAME[reply.piece] + reply.from);

    for (const p of foes) {
      if (p.type === "k") continue;
      const taken = moves.slice(i + 2).some((x, j) => j % 2 === 0 && x.to === p.square && x.captured);
      if (!taken || p.type === "p") continue;
      const sliders = after.attackers(p.square, pov).filter(s => "brq".includes(after.get(s).type));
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
const passTurn = fen => { const f = fen.split(" "); f[1] = f[1] === "w" ? "b" : "w"; f[3] = "-"; return f.join(" "); };
const at = p => `${p.square} 的${NAME[p.type]}`;
const TRICK = {
  fork: x => `雙攻，同時打到${x}`, pin: x => `牽制，${x}被釘住動不了`, skewer: x => `串打，${x}一讓開就吃後面的子`,
  discovered: x => `閃擊，後面的子露出來打到${x}`, trapped: x => `困子，${x}沒有安全的地方可以去`,
};
/** 用一兩句話說明 moves[i] 這一步在做什麼，只說棋盤上看得到、算得出來的事。best：引擎認可的走法 */
export function describe(moves, i, best) {
  const m = moves[i], prev = moves[i - 1], me = m.color, foe = me === "w" ? "b" : "w", P = NAME[m.piece], home = me === "w" ? "1" : "8", up = me === "w" ? 1 : -1;
  const before = new Chess(m.before), after = new Chess(m.after), out = [], say = t => { if (t && out.length < 2) out.push(t); };
  const mine = pieces(after).filter(p => p.color === me), foes = pieces(after).filter(p => p.color === foe), king = mine.find(p => p.type === "k").square, target = foes.find(p => p.type === "k").square;
  const pawn = (f, r, c) => { const p = f >= 97 && f <= 104 && r >= 1 && r <= 8 && after.get(String.fromCharCode(f) + r); return p && p.type === "p" && p.color === c; };
  const file = m.to.charCodeAt(0), rank = +m.to[1], rel = me === "w" ? rank : 9 - rank, near = (a, b) => Math.abs(a.charCodeAt(0) - b.charCodeAt(0));
  const checkers = after.attackers(target, me), check = checkers.length > 0, was = before.inCheck();
  if (after.isCheckmate()) return m.piece === "n" && checkers.length === 1 && [...after.moves({ verbose: true })].length === 0 && ring(target).every(s => after.get(s)?.color === foe) ? "悶殺，王被自己的子圍住，將死。" : `${"rq".includes(m.promotion || m.piece) && target[1] === (me === "w" ? "8" : "1") && m.to[1] === target[1] ? "底線將死" : "將死"}，棋局結束。`;
  if (after.isStalemate()) return "對方沒有合法走法，變成逼和。";
  const risk = exchange(m.after, m.to);
  if (/^O-O/.test(m.san)) say("王車易位，王比較安全，車也出動了");
  if (m.promotion) say(`兵走到底，升變成${NAME[m.promotion]}`);
  if (m.captured) {
    const x = NAME[m.captured], net = VALUE[m.captured] - risk;
    if (m.flags.includes("e")) say("吃過路兵");
    else if (prev?.captured && prev.to === m.to) say(`把${x}吃回來`);
    else if (!after.attackers(m.to, foe).length) say(`吃掉沒人保護的${x}`);
    else if (net > 0) say(risk ? `吃掉${x}，就算被吃回去也有賺` : `吃掉${x}，對方吃回來會虧`);
    else if (net === 0) say(m.piece === m.captured ? `換掉一對${x}` : `用${P}換${x}`);
    else say(best ? `棄${P}吃${x}，後面討得回來` : `用${P}吃${x}，但會被吃回去`);
  }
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
    const free = m.piece === "p" && !foes.some(p => p.type === "p" && near(p.square, m.to) <= 1 && (p.square[1] - rank) * up > 0);
    const guard = mine.find(p => p.square !== m.to && p.type !== "k" && after.attackers(p.square, foe).length && after.attackers(p.square, me).includes(m.to) && !before.attackers(p.square, me).includes(m.from));
    const aim = foes.filter(p => p.type !== "k" && after.attackers(p.square, me).includes(m.to) && !before.attackers(p.square, me).includes(m.from)).sort((a, b) => VALUE[b.type] - VALUE[a.type])[0];
    const kin = t => mine.find(p => p.type === t && p.square !== m.to && after.attackers(p.square, me).includes(m.to));
    const bishops = c => pieces(c).filter(p => p.type === "b" && p.color === me && p.square[1] === home).reduce((n, p) => n + ["e", "d", "b", "g", "a", "h", "f", "c"].flatMap(f => [2, 3, 4, 5, 6, 7].map(r => f + r)).filter(s => !(c.get(s)?.color === me) && c.attackers(s, me).includes(p.square)).length, 0);
    if (risk) say(best ? `${P}放在會被吃的格子，但後面討得回來` : `${P}走到 ${m.to}，對方可以吃`);
    else if (free) say("推進通路兵，離升變更近");
    else if (m.piece === "p" && /^[de][45]$/.test(m.to)) say("用兵佔住中心");
    else if (m.piece === "p" && num > 5 && king[1] === home && near(king, m.to) <= 1 && m.from[1] === (me === "w" ? "2" : "7") && /^[abgh]/.test(king)) say("替王留一個透氣格");
    else if (m.piece === "b" && /^[bg]/.test(m.to) && rel === 2 && m.from[1] === home) say("側翼出象，控制長斜線");
    else if ("nb".includes(m.piece) && m.from[1] === home && num <= 15) { say(`出動${P}`); if (aim) say(`對準 ${at(aim)}`); }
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
    else say(`${P}換到 ${m.to}，沒有立即得失子`);
  }
  return out.join("，") + "。";
}
const ring = s => { const o = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) { const f = s.charCodeAt(0) + x, r = +s[1] + y; if ((x || y) && f >= 97 && f <= 104 && r >= 1 && r <= 8) o.push(String.fromCharCode(f) + r); } return o; };
/** 一串走法走完，先走方多賺幾分（兵 1、馬象 3、車 5、后 9） */
export function gainAfter(moves) {
  let net = 0; moves.forEach(m => { net += (m.color === moves[0].color ? 1 : -1) * gainOf(m); });
  const z = moves.at(-1); if (z?.captured) net -= (z.color === moves[0].color ? 1 : -1) * exchange(z.after, z.to);
  return net;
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
  return king[1] === rank && m.to[1] === rank;
};

export const isStale = fen => new Chess(fen).isStalemate();

/** before / after 都是玩家視角的分數；pv 從失誤前開始，ref 從失誤後（對手）開始 */
export function classify(played, before, after, pv, ref) {
  const tags = [], why = {};
  const add = (k, t) => { if (!tags.includes(k)) { tags.push(k); why[k] = t; } };
  const best = pv[0], reply = ref[0];
  if (isStale(played.after)) return { cats: ["stale"], why: "這步之後對手無路可走，變成和棋。" };
  if (after.mate < 0 && !(before.mate < 0))
    add(isBackRank(ref) ? "a:backrank" : "a:mate", `對手有 ${-after.mate} 步內的將死${reply ? `，從 ${reply.san} 開始` : ""}。`);
  if (before.mate > 0 && !(after.mate > 0))
    add(isBackRank(pv) ? "m:backrank" : "m:mate", `你有 ${before.mate} 步內的將死，從 ${best.san} 開始。`);

  // 你這步剛吃到的子要扣掉，否則正常換子會被當成送子
  const got = gainOf(played), lost = netGain(ref) - got;
  if (lost >= 1) {
    for (const t of themes(ref)) {
      if (t.k === "hang") {
        const what = NAME[reply.captured] + reply.to;
        if (reply.to === played.to) add("into", `${what}走過去會被 ${reply.san} 吃掉，划不來。`);
        else add("left", `${what}沒有顧好，對手可以 ${reply.san}。`);
      } else add("a:" + t.k, `對手 ${t.text}。`);
    }
    const cut = removal(ref); if (cut && !tags.length) add("a:combo", `對手${cut.text}。`);
    if (lost >= 2) add("a:combo", `對手${THEME.combo(reply)}。`);
  }
  const win = netGain(pv);
  if (win >= 1) {
    for (const t of themes(pv)) add("m:" + t.k, `${t.text}。`);
    const cut = removal(pv); if (cut && !tags.some(t => t.startsWith("m:"))) add("m:combo", `你${cut.text}。`);
    if (win >= 2) add("m:combo", `${THEME.combo(best)}。`);
  }
  // 只丟一兵但後面還有更大的戰術時，主因是戰術
  if (["left", "into"].includes(tags[0]) && reply?.captured === "p" && lost >= 3) { const i = tags.findIndex(t => /^a:(fork|pin|skewer|discovered|trapped)$/.test(t)); if (i > 0) tags.unshift(tags.splice(i, 1)[0]); }
  if (!tags.length) add("other", `較好的走法是 ${best.san}。`);
  if (tags.length > 1) for (const c of ["a:combo", "m:combo"]) { const i = tags.indexOf(c); if (i > 0) tags.splice(i, 1); }
  return { cats: tags.slice(0, 3), why: why[tags[0]] };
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

/** 分析一盤；不是這位玩家的棋、變體或步數太少回傳 null */
export async function analyzeGame(engine, pgn, user, depth, tclass) {
  const game = new Chess(); game.loadPgn(pgn);
  const h = game.getHeaders(), moves = game.history({ verbose: true }), u = user.toLowerCase();
  const me = h.White?.toLowerCase() === u ? "w" : h.Black?.toLowerCase() === u ? "b" : null;
  if (!me || moves.length < 6 || (h.Variant && !/^(standard|chess)$/i.test(h.Variant))) return null;

  const evalFen = async (fen, d) => {
    const c = new Chess(fen);
    if (c.isCheckmate()) return { cp: 0, mate: -1, pv: [], over: true };
    if (c.isDraw()) return { cp: 0, mate: null, pv: [] };
    return engine.analyse(fen, d);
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
    const top = await evalFen(m.before, depth + 4), next = await evalFen(m.after, depth + 4), after = flip(next);
    const drop = winp(top) - winp(after);
    if (drop < .12 || uci(m) === top.pv[0]) continue;
    const pv = replay(m.before, top.pv.slice(0, 9)), ref = replay(m.after, next.pv.slice(0, 8));
    if (!pv.length) continue;
    const { cats, why } = classify(m, top, after, pv, ref);
    mistakes.push({
      fen: m.before, ply: i, played: uci(m), playedSan: m.san, best: uci(pv[0]), bestSan: pv[0].san,
      pv: pv.map(uci), ref: ref.map(uci), line: drillLine(pv, top.mate > 0),
      level: drop >= .30 ? "嚴重失誤" : "失誤", drop: +drop.toFixed(3), wb: +winp(top).toFixed(3), wa: +winp(after).toFixed(3),
      cats, why, phase, move: +m.before.split(" ")[5], clock, spent, spentSec: spentSec == null ? null : Math.round(spentSec),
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
    moves: myMoves, hadWin: Math.max(...wp.slice(0, -1)) >= .8, start: moves[0].before, uci: moves.map(uci), wp, bm: evals.map(e => e.pv[0] || ""), stats, mistakes, depth,
  };
}
