// 音效：全部用程式合成，沒有用到任何錄音檔。木頭棋子落在木盤上的聲音＝短促的敲擊雜訊＋幾個很快消失的共振
let ctx = null, bank = {};
const RATE = 44100;
/** 一次敲擊。at 秒數、f 音高倍率、v 音量、bright 敲擊雜訊的清脆度 */
function knock(out, at, f, v, bright) {
  const start = Math.round(at * RATE), n = Math.min(out.length - start, RATE * .22);
  let low = 0, seed = 7 + start;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, on = Math.min(1, i / 22);
    seed = (seed * 16807) % 2147483647; low += ((seed / 1073741823.5 - 1) - low) * bright;
    out[start + i] += on * v * (.62 * Math.sin(6.2832 * 235 * f * t) * Math.exp(-t * 42) + .42 * Math.sin(6.2832 * 610 * f * t) * Math.exp(-t * 68) + .26 * Math.sin(6.2832 * 1340 * f * t) * Math.exp(-t * 105) + .14 * Math.sin(6.2832 * 2480 * f * t) * Math.exp(-t * 150) + .95 * low * Math.exp(-t * 210));
  }
}
/** 柔和的提示音 */
function tone(out, at, f, v, len) {
  const start = Math.round(at * RATE), n = Math.min(out.length - start, len * RATE);
  for (let i = 0; i < n; i++) { const t = i / RATE; out[start + i] += v * Math.min(1, i / 180) * Math.min(1, (n - i) / 400) * Math.exp(-t * 5.2 / len) * (Math.sin(6.2832 * f * t) + .22 * Math.sin(12.5664 * f * t) + .06 * Math.sin(18.85 * f * t)); }
}
const MAKE = {
  move: [.24, o => knock(o, 0, 1, .62, .42)],
  capture: [.32, o => { knock(o, 0, 1.5, .85, .85); knock(o, .052, .86, .7, .6); }],
  castle: [.4, o => { knock(o, 0, 1.02, .58, .42); knock(o, .13, .92, .62, .42); }],
  check: [.42, o => { knock(o, 0, 1.24, .74, .6); tone(o, .03, 988, .2, .32); }],
  promote: [.6, o => { knock(o, 0, 1, .6, .42); tone(o, .07, 659, .2, .2); tone(o, .16, 988, .22, .4); }],
  ok: [.6, o => { tone(o, 0, 659, .26, .24); tone(o, .1, 880, .28, .46); }],
  no: [.42, o => { tone(o, 0, 262, .32, .2); tone(o, .12, 208, .34, .28); }],
  win: [1.2, o => { tone(o, 0, 523, .24, .3); tone(o, .13, 659, .24, .3); tone(o, .26, 784, .24, .34); tone(o, .39, 1047, .28, .75); }],
  end: [.9, o => { tone(o, 0, 440, .26, .35); tone(o, .2, 330, .28, .65); }],
};
export const KINDS = Object.keys(MAKE);
export function render(kind) {
  const [len, make] = MAKE[kind], o = new Float32Array(Math.ceil(len * RATE)); make(o);
  for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 1.1) * .8;
  return o;
}
/** iPhone 只准在手指動作裡啟動聲音；來電或切換 App 後也要重新喚醒 */
export function wake() {
  try {
    if (!ctx) { if (navigator.audioSession) navigator.audioSession.type = "ambient"; ctx = new AudioContext({ latencyHint: "interactive" }); }
    if (ctx.state !== "running") ctx.resume().catch(() => {});
  } catch {}
}
export function play(kind, delay = 0) {
  try {
    wake(); if (!ctx) return;
    if (!bank[kind]) { const d = render(kind); bank[kind] = ctx.createBuffer(1, d.length, RATE); bank[kind].copyToChannel(d, 0); }
    const s = ctx.createBufferSource(); s.buffer = bank[kind]; s.connect(ctx.destination); s.start(ctx.currentTime + delay);
  } catch {}
}
/** 依走法選音效，順序跟一般棋站一樣：將軍、升變、吃子、易位、普通 */
export const moveKind = m => /[+#]/.test(m.san) ? "check" : m.promotion ? "promote" : m.captured ? "capture" : /^O-O/.test(m.san) ? "castle" : "move";
