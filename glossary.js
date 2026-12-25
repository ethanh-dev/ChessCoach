// 名詞解釋：說明文字裡的術語可以點，點了看解釋和示範棋盤
/** [代號, 名稱, 英文, 解釋, 示範局面, 標記的格子, 箭頭, 說明文字裡會出現的其他寫法] */
const LIST = [
  ["pillsbury", "皮爾斯伯里馬", "Pillsbury knight", "馬跳到 e5（黑方是 e4），由自己的兵保護，對準對方王翼。它很難趕走，又能配合后和象進攻王。名字來自十九世紀末的美國棋手 Pillsbury，他常靠這匹馬贏棋。", "r1bq1rk1/pp1n1ppp/2pbpn2/3pN3/3P1P2/2NBP3/PPP3PP/R1BQ1RK1 b - - 0 1", "e5 d4", ["e5f7"]],
  ["outpost", "前哨站", "Outpost", "深入對方陣地、有自己的兵保護，而且對方沒有兵能來趕走的格子。馬站在這裡特別強。", "6k1/pp3ppp/3p4/3N4/4P3/8/PP3PPP/6K1 w - - 0 1", "d5 e4", []],
  ["removal", "除去防守者", "Removing the defender", "先吃掉或換掉負責保護的子，原本被保護的子就變成可以白吃。看到吃不下的子，先找是誰在保護它。", "r3r1k1/ppq2ppp/2n2n2/3p4/6b1/2B1PN2/PPP1BPPP/R2Q1RK1 w - - 0 1", "f6 d5", ["c3f6", "d1d5"], "除掉保護"],
  ["fork", "雙攻", "Fork", "一顆子同時攻擊兩個以上的目標，對方一步只能救一個。馬和兵最常做到。", "r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1", "c7", ["c7e8", "c7a8"], "同時威脅"],
  ["pin", "牽制", "Pin", "一顆子後面就是更重要的子，它一走開，後面的就會被吃。後面如果是王，規則上不准離開這條線。", "4k3/8/4n3/8/8/8/8/4R1K1 b - - 0 1", "e6", ["e1e8"], "釘在王前面"],
  ["skewer", "串打", "Skewer", "和牽制相反：前面是比較重要的子，被攻擊只好讓開，後面的子就被吃掉。", "7q/8/8/4k3/8/2B5/8/6K1 b - - 0 1", "e5 h8", ["c3h8"]],
  ["discovered", "閃擊", "Discovered attack", "前面的子走開，露出後面的車、象或后去攻擊。走開的子還能順便做別的事，等於一步做兩件事。", "4q1k1/8/8/8/4N3/8/8/4R1K1 w - - 0 1", "e4", ["e4f6", "e1e8"], "一走開，後面的子"],
  ["double", "雙將", "Double check", "兩顆子同時將軍。吃掉或擋住都只能處理一顆，所以王一定要走。", "4k3/8/5N2/8/8/8/8/4R1K1 b - - 0 1", "e8", ["f6e8", "e1e8"]],
  ["trapped", "困子", "Trapped piece", "一顆子能去的格子都會被吃，對方只要再來攻擊它，它就丟了。深入對方陣地前，先看好退路。", "2k5/Bpp5/1p6/8/8/8/8/6K1 w - - 0 1", "a7", [], "沒有安全的退路"],
  ["backrank", "底線將死", "Back-rank mate", "王被自己前面的兵擋住出不來，對方的車或后走到底線就將死。", "3R2k1/5ppp/8/8/8/8/8/6K1 b - - 0 1", "g8", ["d8g8"]],
  ["smothered", "悶殺", "Smothered mate", "王被自己的子團團圍住，馬一將軍就將死。只有馬能做到，因為牠可以跳過別的子。", "6rk/5Npp/8/8/8/8/8/6K1 b - - 0 1", "h8", ["f7h8"]],
  ["ep", "吃過路兵", "En passant", "對方的兵從起點一次走兩格，停在你的兵旁邊時，你可以立刻斜走一格把它吃掉，當作它只走了一格。只有下一步能這樣吃。", "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2", "d5", ["e5d6"], "過路兵"],
  ["passed", "通路兵", "Passed pawn", "前面和左右兩條直線都沒有對方的兵擋路，可以一路衝去升變。殘局裡常常決定勝負。", "4k3/pp6/8/3P4/8/8/PP6/4K3 w - - 0 1", "d5", ["d5d8"]],
  ["halfopen", "半開放線", "Half-open file", "這條直線上沒有自己的兵，只剩對方的兵。車放在這裡可以一直盯著那個兵。", "r5k1/pp3ppp/3p4/8/8/8/PP3PPP/3R2K1 w - - 0 1", "d6", ["d1d6"]],
  ["open", "開放線", "Open file", "整條直線上沒有任何兵。車佔住後能直接攻進對方陣地。", "r5k1/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1", "", ["d1d8"]],
  ["seventh", "第七橫線", "Seventh rank", "車走到對方兵的起始橫線，可以橫掃還沒動的兵，還能把王關在底線。", "r5k1/pR3ppp/8/8/8/8/P4PPP/6K1 w - - 0 1", "b7", ["b7a7", "b7f7"]],
  ["doubled", "雙車疊線", "Doubled rooks", "兩個車排在同一條直線上互相保護，力量加倍。", "r5k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1", "d1 d2", ["d2d8"]],
  ["battery", "后象同線", "Battery", "后和象排在同一條斜線上互相撐腰，常用來瞄準對方王前的兵。象在前可以先吃，后在前有機會直接將死。", "5rk1/5ppp/8/8/8/3B4/2Q2PPP/6K1 w - - 0 1", "c2 d3", ["d3h7"]],
  ["fianchetto", "側翼出象", "Fianchetto", "馬前面的兵先走一格（g3 或 b3，黑方 g6 或 b6），象出到 g2、b2（黑方 g7、b7），控制整條長斜線，也能保護王。", "4k3/8/8/8/8/6P1/5PBP/6K1 w - - 0 1", "g2", ["g2a8"]],
  ["luft", "透氣格", "Luft", "把王前的一個兵往前走一格，讓王多一個出口，避免底線被將死。", "6k1/5pp1/7p/8/8/8/8/3R2K1 b - - 0 1", "h7 h6", ["g8h7"]],
  ["castle", "王車易位", "Castling", "王往車的方向走兩格，車跳到王的另一邊。一步就讓王安全、車出動。王和車都沒動過、中間沒有子、王沒被將軍，也不經過或走到被攻擊的格子才可以。", "4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1", "", ["e1g1", "h1f1"]],
  ["center", "中心", "Center", "棋盤中間的 d4、e4、d5、e5。佔住或控制這四格，你的子活動空間大，對方的比較擠。", "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", "d4 e4 d5 e5", []],
  ["promote", "升變", "Promotion", "兵走到對方底線，馬上變成后、車、象或馬，通常選后。", "8/4P3/8/8/8/2k5/8/4K3 w - - 0 1", "e7", ["e7e8"]],
  ["stalemate", "逼和", "Stalemate", "輪到的一方沒被將軍，但沒有任何合法走法，直接算和棋。大優時最怕走成這樣。", "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1", "h8", []],
  ["doubledpawns", "疊兵", "Doubled pawns", "兩個自己的兵排在同一條直線上，不能互相保護，前面的還擋住後面的。好處是旁邊會多一條開放的線給車用。", "4k3/1pp2ppp/2p5/8/4P3/8/PPP2PPP/4K3 w - - 0 1", "c6 c7", []],
  ["isolated", "孤兵", "Isolated pawn", "左右兩條直線都沒有自己的兵，所以沒有兵能保護它。它控制中心格子，但到殘局容易被圍攻。", "4k3/pp3ppp/8/3p4/8/4P3/PP3PPP/4K3 w - - 0 1", "d5", []],
  ["badbishop", "壞象", "Bad bishop", "被自己的兵擋住的象。兵站在跟象同色的格子上，象就沒什麼地方可以去。", "2b1k3/pp3ppp/4p3/3pP3/3P4/8/PP3PPP/4KB2 w - - 0 1", "c8 e6 d5", []],
  ["chain", "兵鏈", "Pawn chain", "幾個兵斜著排、一個保護一個。最後面那個叫根，沒有兵保護它，要拆兵鏈通常從這裡打。", "4k3/pp3ppp/4p3/3pP3/3P4/2P5/PP3PPP/4K3 b - - 0 1", "c3 d4 e5", []],
  ["fakesac", "假棄子", "Sham sacrifice", "看起來送掉一顆子，其實幾步內一定討得回來。例如黑馬吃 e4，白馬吃回後，黑方用 d5 同時攻擊象和馬。", "r1bqkb1r/pppp1ppp/2n5/4p3/2B1n3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5", "e4", ["c3e4", "d7d5"]],
];
export const TERMS = Object.fromEntries(LIST.map(([k, name, en, text, fen, marks, arrows]) => [k, { name, en, text, fen, marks: marks ? marks.split(" ") : [], arrows }]));
const WORDS = LIST.flatMap(([k, name, , , , , , alias]) => [[name, k], ...(alias ? [[alias, k]] : [])]).sort((a, b) => b[0].length - a[0].length);
const FIND = new RegExp(WORDS.map(w => w[0]).join("|"), "g"), KEY = Object.fromEntries(WORDS);
/** 把文字裡第一次出現的術語變成可以點的按鈕。傳入的文字必須已經做過 HTML 轉義 */
export function linkTerms(html) {
  const seen = new Set();
  return html.replace(FIND, w => { const k = KEY[w]; if (seen.has(k)) return w; seen.add(k); return `<button type="button" class="term" data-act="term" data-t="${k}">${w}</button>`; });
}
