// 音效：棋子的聲音是真的木棋盤錄音（wood.js），答對答錯、輸贏的提示音用程式合成
import { PLACE, CLACK } from "./wood.js";
let ctx = null, bank = {};
const RATE = 44100;
const pcm = b => { const d = atob(b), o = new Float32Array(d.length / 2); for (let i = 0; i < o.length; i++) { const v = d.charCodeAt(2 * i) | d.charCodeAt(2 * i + 1) << 8; o[i] = (v > 32767 ? v - 65536 : v) / 32768; } return o; };
const place = pcm(PLACE), clack = pcm(CLACK);
/** 放一次錄音。at 秒數、f 音高倍率、v 音量 */
function hit(out, at, wood, f, v) {
  const start = Math.round(at * RATE), n = Math.min(out.length - start, Math.floor((wood.length - 1) / f));
  for (let i = 0; i < n; i++) { const p = i * f, k = Math.floor(p); out[start + i] += v * (wood[k] + (wood[k + 1] - wood[k]) * (p - k)); }
}
/** 柔和的提示音 */
function tone(out, at, f, v, len) {
  const start = Math.round(at * RATE), n = Math.min(out.length - start, len * RATE);
  for (let i = 0; i < n; i++) { const t = i / RATE; out[start + i] += v * Math.min(1, i / 180) * Math.min(1, (n - i) / 400) * Math.exp(-t * 5.2 / len) * (Math.sin(6.2832 * f * t) + .22 * Math.sin(12.5664 * f * t) + .06 * Math.sin(18.85 * f * t)); }
}
const MAKE = {
  move: [.12, o => hit(o, 0, place, 1, .8)],
  capture: [.2, o => { hit(o, 0, clack, 1, .85); hit(o, .055, place, .95, .8); }],  // 先碰到對方的子，再落到棋盤
  castle: [.3, o => { hit(o, 0, place, 1, .75); hit(o, .14, place, .91, .8); }],
  check: [.22, o => { hit(o, 0, place, 1.12, .9); hit(o, .07, clack, 1.1, .75); }],
  promote: [.34, o => { hit(o, 0, place, 1, .75); hit(o, .1, place, 1.12, .75); hit(o, .2, clack, 1.2, .8); }],
  ok: [.6, o => { tone(o, 0, 659, .26, .24); tone(o, .1, 880, .28, .46); }],
  no: [.42, o => { tone(o, 0, 262, .32, .2); tone(o, .12, 208, .34, .28); }],
  win: [1.2, o => { tone(o, 0, 523, .24, .3); tone(o, .13, 659, .24, .3); tone(o, .26, 784, .24, .34); tone(o, .39, 1047, .28, .75); }],
  end: [.9, o => { tone(o, 0, 440, .26, .35); tone(o, .2, 330, .28, .65); }],
};
const WOOD = new Set(["move", "capture", "castle", "check", "promote"]);
export const KINDS = Object.keys(MAKE);
export function render(kind) {
  const [len, make] = MAKE[kind], o = new Float32Array(Math.ceil(len * RATE)); make(o);
  for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 1.1) * .9;
  return o;
}
/** iPhone：預設的音訊類型會被側邊的靜音鍵關掉，要設成 playback 才聽得到（代價是會暫停正在播的音樂） */
let loud = true;
export function setLoud(v) { loud = v; try { if (navigator.audioSession) navigator.audioSession.type = v ? "playback" : "ambient"; } catch {} }
export const hasSilent = !!navigator.audioSession;
/** iPhone 只准在手指動作裡啟動聲音；來電或切換 App 後也要重新喚醒 */
export function wake() {
  try {
    if (ctx?.state === "closed") ctx = null;
    if (!ctx) { setLoud(loud); ctx = new AudioContext({ latencyHint: "interactive" }); bank = {}; }
    if (ctx.state !== "running") ctx.resume().catch(() => {});
  } catch {}
}
/** 切到別的 App 再回來，iPhone 的聲音引擎常常顯示正常卻沒有聲音，所以離開時關掉，下次碰螢幕重開 */
if (hasSilent) document.addEventListener("visibilitychange", () => { if (document.hidden && ctx) { const c = ctx; ctx = null; bank = {}; c.close().catch(() => {}); } });
export function play(kind, delay = 0) {
  try {
    wake(); if (!ctx) return;
    if (!bank[kind]) { const d = render(kind); bank[kind] = ctx.createBuffer(1, d.length, RATE); bank[kind].copyToChannel(d, 0); }
    const s = ctx.createBufferSource(); s.buffer = bank[kind]; if (WOOD.has(kind)) s.playbackRate.value = .96 + Math.random() * .08;  // 每一下略有不同，不會像機器
    s.connect(ctx.destination); s.start(ctx.currentTime + delay);
  } catch {}
}
/** 依走法選音效，順序跟一般棋站一樣：將軍、升變、吃子、易位、普通 */
export const moveKind = m => /[+#]/.test(m.san) ? "check" : m.promotion ? "promote" : m.captured ? "capture" : /^O-O/.test(m.san) ? "castle" : "move";
