// 棋盤元件：點選或拖曳走子、升變、箭頭、走子動畫
import { Chess } from "./chess.js";
import { NAME } from "./analysis.js";
import { viaSwitch, pad, played } from "./feel.js";

export const GREEN = "rgba(36,115,74,.88)", RED = "rgba(206,66,44,.82)", ORANGE = "rgba(236,158,44,.86)", LIME = "rgba(120,176,74,.9)";
const FILES = "abcdefgh";
/** 走法評價的小圓標，畫在格子右上角 */
const BADGE = {
  brill: ["#179b8c", "!!"], great: ["#4a7fb8", "!"], tricky: ["#8a63c9", "!?"], book: ["#a5764a", '<path d="M0-.065C-.03-.09-.075-.095-.115-.085v.15C-.075.055-.03.06 0 .085.03.06.075.055.115.065v-.15C.075-.095.03-.09 0-.065z" fill="#fff"/><path d="M0-.06V.075" stroke="#a5764a" stroke-width=".018"/>'],
  best: ["#2f8f5a", '<polygon points="0.000,-0.119 0.032,-0.038 0.119,-0.033 0.052,0.023 0.073,0.107 0.000,0.061 -0.073,0.107 -0.052,0.023 -0.119,-0.033 -0.032,-0.038" fill="#fff" stroke="#fff" stroke-width=".02" stroke-linejoin="round"/>'],
  good: ["#5f9e52", '<path d="M-.115-.005h.045v.105h-.045zM-.045-.005L.005-.115c.035 0 .045.025.04.05l-.012.045h.06c.025 0 .035.02.03.04l-.02.06c-.005.015-.015.02-.03.02h-.118z" fill="#fff" stroke="#fff" stroke-width=".014" stroke-linejoin="round"/>'],
  ok: ["#8a9a6c", '<path d="M-.1 0l.07.08L.1-.09" fill="none" stroke="#fff" stroke-width=".055" stroke-linecap="round" stroke-linejoin="round"/>'],
  slip: ["#d19a22", "?!"], miss: ["#e07b33", "?"], lost: ["#d8655f", '<path d="M-.075-.075l.15.15M.075-.075l-.15.15" fill="none" stroke="#fff" stroke-width=".055" stroke-linecap="round"/>'], blunder: ["#d2452f", "??"],
  win: ["#5f9e52", '<path d="M-.11.075L-.125-.06l.065.055L0-.1l.06.095L.125-.06.11.075z" fill="#fff" stroke="#fff" stroke-width=".015" stroke-linejoin="round"/>'], lose: ["#d2452f", '<path d="M-.065-.105v.21" stroke="#fff" stroke-width=".035" stroke-linecap="round"/><path d="M-.05-.1h.15l-.045.055L.1.01h-.15z" fill="#fff"/>'], draw: ["#8a8177", "½"],
};
export const TONE = Object.fromEntries(Object.entries(BADGE).map(([k, v]) => [k, v[0]]));
const badge = (k, x, y, r = .2) => { const [c, t] = BADGE[k]; return `<g transform="translate(${x} ${y}) scale(${r / .2})"><circle r=".2" fill="${c}" stroke="#fff" stroke-width=".025"/>${t[0] === "<" ? t : `<text y=".09" text-anchor="middle" font-size=".25" font-weight="800" fill="#fff" font-family="system-ui,sans-serif">${t}</text>`}</g>`; };
export const badgeIcon = k => BADGE[k] ? `<svg class="mark" viewBox="-.23 -.23 .46 .46" aria-hidden="true">${badge(k, 0, 0)}</svg>` : "";
const calm = matchMedia("(prefers-reduced-motion: reduce)");

export class Board {
  constructor(el, { orient, onMove }) {
    this.el = el; this.orient = orient; this.onMove = onMove;
    el.className = "frame";
    el.innerHTML = `<div class="board"></div><svg class="arrows" viewBox="0 0 8 8"></svg><div class="promo" hidden></div>`;
    [this.grid, this.svg, this.promo] = el.children; if (onMove && viaSwitch) this.cover();
    this.grid.onpointerdown = e => this.down(e);
    this.grid.onpointermove = e => this.drag(e);
    this.grid.onpointerup = e => this.up(e);
    this.grid.onpointercancel = () => { this.held = null; this.render(); };
    this.promo.onclick = e => {
      const u = e.target.dataset.u; this.promo.hidden = true;
      if (u) this.play(this.legal(this.sel).find(m => m.to === u.slice(2, 4) && m.promotion === u[4]));
      else { this.sel = null; this.render(); }
    };
  }
  /** iPhone：手指碰到的是蓋在上面的隱形開關，再轉給底下的格子。走了棋，放手時才震 */
  cover() {
    const at = e => document.elementsFromPoint(e.clientX, e.clientY).find(x => this.grid.contains(x) && x.closest("[data-s]"));
    this.pad = pad(this.el, { end: (t, off) => !off && played() }); this.el.insertBefore(this.pad.box, this.promo);
    this.pad.input.addEventListener("pointerdown", e => { const target = at(e); if (target) this.down({ target, button: e.button, clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, preventDefault() {} }); });
  }
  /** opts: movable, marks[], ring(格), arrows[[uci,color]], from(uci,動畫), badge[格,評價] */
  set(fen, opts = {}) {
    const same = fen === this.fen && opts.movable && !opts.from;  // 只是更新旁邊的說明時，選到一半的子不要被取消
    this.fen = fen; this.chess = new Chess(fen); this.opts = opts; if (!same) { this.sel = null; this.held = null; this.promo.hidden = true; }
    this.render();
    if (opts.from && !calm.matches) {
      const [a, b] = [opts.from.slice(0, 2), opts.from.slice(2, 4)].map(s => this.xy(s));
      this.piece(opts.from.slice(2, 4))?.animate([{ transform: `translate(${(a[0] - b[0]) * 100}%,${(a[1] - b[1]) * 100}%)`, zIndex: 3 }, { transform: "none", zIndex: 3 }], { duration: 170, easing: "ease-out" });
    }
  }
  xy(s) { const x = FILES.indexOf(s[0]), y = 8 - s[1]; return this.orient === "w" ? [x, y] : [7 - x, 7 - y]; }
  piece(s) { return this.grid.querySelector(`[data-s=${s}] .pc`); }
  legal(s) { return this.chess.moves({ square: s, verbose: true }); }
  render() {
    const { marks = [], arrows = [], ring, tint = {} } = this.opts, to = this.sel ? this.legal(this.sel).map(m => m.to) : [];
    const check = this.chess.inCheck() ? this.chess.turn() : null;
    if (this.built !== this.orient) this.build();
    for (const q of this.grid.children) {
      const s = q.dataset.s, p = this.chess.get(s), pc = p ? `pc pc-${p.color}${p.type}` : "";
      const cls = ["sq", q.dataset.c, marks.includes(s) && "last", this.sel === s && "sel", ring === s && "ring", tint[s],
        to.includes(s) && (p ? "take" : "to"), p?.type === "k" && p.color === check && "check"].filter(Boolean).join(" ");
      if (q.className !== cls) q.className = cls;
      let e = q.querySelector(".pc");
      if (!p) { e?.remove(); q.removeAttribute("aria-label"); continue; }
      if (!e) { e = document.createElement("span"); q.prepend(e); }
      if (e.className !== pc) e.className = pc;
      if (e.style.transform) e.style.transform = "";
      const label = `${s} ${p.color === "w" ? "白" : "黑"}${NAME[p.type]}`; if (q.getAttribute("aria-label") !== label) q.setAttribute("aria-label", label);
    }
    this.el.classList.toggle("right", !!this.opts.right);
    this.grid.classList.toggle("live", !!(this.opts.movable || this.opts.pick)); if (this.pad) this.pad.box.hidden = !this.opts.movable;
    this.svg.innerHTML = arrows.map(([u, color]) => {
      const [x1, y1] = this.xy(u.slice(0, 2)), [x2, y2] = this.xy(u.slice(2, 4)), len = Math.hypot(x2 - x1, y2 - y1), n = len - .45;
      return `<path transform="translate(${x1 + .5} ${y1 + .5}) rotate(${Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI})" d="M0-.1H${n}V-.32L${len} 0L${n} .32V.1H0A.1.1 0 0 1 0-.1Z" fill="${color}"/>`;
    }).join("");
    for (const [s, k] of [...(this.opts.badge ? [this.opts.badge] : []), ...(this.opts.badges || [])]) if (BADGE[k]) { const [x, y] = this.xy(s); this.svg.innerHTML += badge(k, Math.min(7.77, x + .92), Math.max(.23, y + .08), .22); }
  }
  /** 格子只在第一次和換邊時建立 */
  build() {
    this.built = this.orient; let html = "";
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const fx = this.orient === "w" ? x : 7 - x, r = this.orient === "w" ? 8 - y : y + 1;
      html += `<div data-s="${FILES[fx]}${r}" data-c="${(fx + r) % 2 ? "d" : "l"}">${x ? "" : `<i class="rank" aria-hidden="true">${r}</i>`}${y < 7 ? "" : `<i class="file" aria-hidden="true">${FILES[fx]}</i>`}</div>`;
    }
    this.grid.innerHTML = html;
  }
  down(e) {
    const s = e.target.closest("[data-s]")?.dataset.s;
    if (s && this.opts.pick) { e.preventDefault(); return this.opts.pick(s); }
    if (!s || !this.opts.movable || e.button) return;
    e.preventDefault();
    if (this.sel && this.go(s)) return;
    const p = this.chess.get(s), again = this.sel === s;
    this.sel = p?.color === this.chess.turn() ? s : null;
    this.render();
    if (this.sel) { this.held = { s, x: e.clientX, y: e.clientY, again }; try { this.grid.setPointerCapture(e.pointerId); } catch {} }
  }
  drag(e) {
    if (!this.held) return;
    const dx = e.clientX - this.held.x, dy = e.clientY - this.held.y;
    if (!this.held.moved && Math.hypot(dx, dy) < 5) return;
    this.held.moved = true;
    const pc = this.piece(this.held.s); pc.style.transform = `translate(${dx}px,${dy}px) scale(1.1)`; pc.parentElement.classList.add("held");
  }
  up(e) {
    const h = this.held; this.held = null;
    if (!h) return;
    if (!h.moved) { if (h.again) { this.sel = null; this.render(); } return; }
    const b = this.grid.getBoundingClientRect(), x = Math.floor((e.clientX - b.left) / b.width * 8), y = Math.floor((e.clientY - b.top) / b.height * 8);
    const s = x >= 0 && x < 8 && y >= 0 && y < 8 ? (this.orient === "w" ? FILES[x] + (8 - y) : FILES[7 - x] + (y + 1)) : null;
    this.dropped = true;
    if (!s || !this.go(s)) this.render();
    this.dropped = false;
  }
  go(s) {
    const opts = this.legal(this.sel).filter(m => m.to === s);
    if (!opts.length) return false;
    if (opts.length === 1) { this.play(opts[0]); return true; }
    this.promo.innerHTML = opts.map(m => `<button type="button" data-u="${m.from}${m.to}${m.promotion}" class="pc-${m.color}${m.promotion}" aria-label="升變成${NAME[m.promotion]}"></button>`).join("");
    this.promo.hidden = false; this.render();
    return true;
  }
  play(m) { this.onMove?.(m, this.dropped); }
}
