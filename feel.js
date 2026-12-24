// 震動。Android 用標準的 vibrate；iPhone 沒有開放，只能靠系統開關元件被手指點到時的那一下。
// iOS 26.5 起，程式自己去點開關不會震，所以棋盤外包一層 label，讓真的走了一步的那次點擊去切換開關。
const PATTERN = { move: 14, capture: 30, castle: [14, 100, 14], check: [22, 45, 22], promote: [14, 50, 30], ok: 20, no: [35, 55, 35], win: [30, 60, 30, 60, 70], end: 60 };
const native = typeof navigator.vibrate === "function" && matchMedia("(pointer: coarse)").matches;
const ios = !navigator.vibrate && "switch" in HTMLInputElement.prototype && navigator.maxTouchPoints > 0;
export const canFeel = native || ios;
let on = () => true, armed = false, box = null;
export const setFeel = v => { on = v; };
export function feel(kind, delay = 0) { if (native && on()) setTimeout(() => navigator.vibrate(PATTERN[kind]), delay * 1000); }
/** iPhone：包住棋盤的外層。沒走棋的點擊會被擋下，不會亂震 */
export function tapLayer() {
  if (!ios) return null;
  if (!box) {
    box = Object.assign(document.createElement("input"), { type: "checkbox", id: "tick", tabIndex: -1 });
    box.setAttribute("switch", ""); box.setAttribute("aria-hidden", "true"); box.className = "tick";
    box.addEventListener("click", e => e.stopPropagation());
    document.body.append(box);
    addEventListener("pointerdown", () => { armed = false; }, true);
  }
  const l = document.createElement("label"); l.htmlFor = "tick"; l.className = "tap";
  l.addEventListener("click", e => { if (!armed || !on()) e.preventDefault(); armed = false; });
  return l;
}
/** 走了一步：用點的就等這次點擊去震；用拖的只有 iOS 26.4 以前能由程式補震 */
export function moved(dropped) {
  if (!ios || !on()) return;
  if (dropped) box?.click(); else armed = true;
}
