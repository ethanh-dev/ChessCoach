// 震動。Android 用標準的 vibrate，可以有輕重長短。
// iPhone 不開放網頁震動，唯一的路是「手指真的點到系統開關」時的那一下輕震（iOS 17.4 起；26.5 之後用程式代按無效）。
// 所以把棋盤和主要按鈕接到一個看不見的開關：這一下點擊真的走了棋，才讓它撥動。拖曳、滑動不算點擊，不會震。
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
/** 看不見的開關，外面包著會被點到的 label */
function wire(cls) {
  const l = document.createElement("label"), s = document.createElement("input");
  l.className = cls; l.setAttribute("aria-hidden", cls === "tick"); s.type = "checkbox"; s.setAttribute("switch", ""); s.tabIndex = -1; s.setAttribute("aria-hidden", "true"); s.className = "tick-sw";
  s.addEventListener("click", e => e.stopPropagation()); l.append(s); return l;
}
/** 棋盤：這一下真的走了棋才震 */
export function feelBoard(grid) {
  if (!viaSwitch) return;
  const l = wire("tick-board"); grid.replaceWith(l); l.prepend(grid);
  l.addEventListener("click", e => { if (e.target.matches(".tick-sw")) return; if (!armed || !on()) e.preventDefault(); armed = false; });
}
if (viaSwitch) {
  document.addEventListener("pointerdown", () => { armed = false; }, true);
  const dress = () => { for (const b of document.querySelectorAll(".look button:not(:has(>.tick)),.bar-main button:not(:has(>.tick))")) {
    const l = wire("tick"); b.append(l);
    l.addEventListener("click", e => {
      if (e.target !== l) return; if (b.disabled) return e.preventDefault(); if (!on()) return e.preventDefault(), pass(e);
      pass(e);
    });
    // 按鈕的動作會重畫畫面，先讓開關撥完再做，不然開關已經不在了
    const pass = e => { e.stopPropagation(); setTimeout(() => b.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: e.clientX, clientY: e.clientY }))); };
  } };
  new MutationObserver(dress).observe(document.body, { childList: true, subtree: true }); dress();
}
