// 震動。Android 用標準的 vibrate，可以有輕重長短。
// iPhone 不開放網頁震動，唯一的路是「手指真的撥動系統開關」時的那一下輕震（用程式代按無效）。所以：
//   按鈕：蓋一層接到隱形開關的 label，按下去就震。
//   棋盤：手指碰到的其實是一個隱形的大開關（pad）。放開手指時 Safari 會撥動它一次 → 真的走了棋才放行，沒走就攔下來。
//   滑動棋譜不震：試過，手感很怪，放手時多出的那次點擊還會打斷滑動。
// 做法參考 WebKit 的 CheckboxSwitch.cpp，以及 ios-haptics、web-haptics（MIT）。
const PATTERN = { move: 14, capture: 30, castle: [14, 100, 14], check: [22, 45, 22], promote: [14, 50, 30], ok: 20, no: [35, 55, 35], win: [30, 60, 30, 60, 70], end: 60 };
const touch = matchMedia("(pointer: coarse)").matches, android = typeof navigator.vibrate === "function";
export const viaSwitch = touch && !android && "switch" in HTMLInputElement.prototype;
export const canFeel = touch && android || viaSwitch;
let on = () => true, armed = false;
export const setFeel = v => { on = v; };
export function feel(kind, delay = 0) {
  if (!canFeel || !on()) return;
  if (viaSwitch) armed = true; else setTimeout(() => navigator.vibrate(PATTERN[kind]), delay * 1000);
}
function make(tag, cls) {
  const l = document.createElement(tag), s = document.createElement("input");
  l.className = cls; l.setAttribute("aria-hidden", "true"); s.type = "checkbox"; s.setAttribute("switch", ""); s.tabIndex = -1;
  s.addEventListener("click", e => e.stopPropagation()); l.append(s); return [l, s];
}
/** 隱形的大開關，蓋在 host 上。放開手指時 end() 回傳 true 才震 */
export function pad(host, end) {
  // 開關做得比棋盤寬四倍，手指永遠在它的同一側，拖子的途中才不會誤震
  const [box, s] = make("div", "tick-pad"), place = () => { s.style.left = s.checked ? "-286%" : "-14%"; };
  let live = false;
  const reset = () => { s.removeAttribute("switch"); requestAnimationFrame(() => { s.setAttribute("switch", ""); place(); }); };
  s.addEventListener("touchstart", e => { if (e.touches.length !== 1) return; place(); live = true; }, { passive: true });
  for (const k of ["touchend", "touchcancel"]) s.addEventListener(k, e => {
    if (!live) return; live = false; const yes = k === "touchend" && end(); if (yes && on()) return;
    if (e.cancelable) e.preventDefault(); reset();
  }, { passive: false });
  place(); host.append(box); return { box, input: s };
}
/** 這次碰觸有沒有真的走棋 */
export const played = () => { const a = armed; armed = false; return a; };
if (viaSwitch) {
  document.addEventListener("pointerdown", () => { armed = false; }, true);
  const dress = () => { for (const b of document.querySelectorAll(".look button:not(:has(>.tick)),.bar-main button:not(:has(>.tick))")) {
    const [l] = make("label", "tick"); b.append(l);
    l.addEventListener("click", e => {
      if (e.target !== l) return; if (b.disabled) return e.preventDefault(); if (!on()) e.preventDefault();
      // 按鈕的動作會重畫畫面，先讓開關撥完再做，不然開關已經不在了
      e.stopPropagation(); setTimeout(() => b.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: e.clientX, clientY: e.clientY })));
    });
  } };
  new MutationObserver(dress).observe(document.body, { childList: true, subtree: true }); dress();
}
