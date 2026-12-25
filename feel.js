// 震動：只用標準的 vibrate（Android）。iPhone 沒有開放，硬做要在棋盤上蓋一個隱形開關，點棋子時整塊會閃，所以不做。
const PATTERN = { move: 14, capture: 30, castle: [14, 100, 14], check: [22, 45, 22], promote: [14, 50, 30], ok: 20, no: [35, 55, 35], win: [30, 60, 30, 60, 70], end: 60 };
export const canFeel = typeof navigator.vibrate === "function" && matchMedia("(pointer: coarse)").matches;
let on = () => true;
export const setFeel = v => { on = v; };
export function feel(kind, delay = 0) { if (canFeel && on()) setTimeout(() => navigator.vibrate(PATTERN[kind]), delay * 1000); }
