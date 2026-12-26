// Stockfish.js 的 Web Worker 包裝
export class Engine {
  /** quiet：引擎這麼多毫秒都沒有任何輸出，就當作它壞了。0 是不檢查 */
  constructor(quiet = 0) {
    this.quiet = quiet;
    this.w = new Worker(new URL("./sf.js", import.meta.url));
    this.w.onmessage = e => this.line(String(e.data));
    this.w.onerror = e => { e.preventDefault?.(); this.dead = e.message || "引擎載入失敗"; this.job?.reject(new Error(this.dead)); this.job = null; };
    this.queue = Promise.resolve();
    this.ready = this.run(["uci"], l => l === "uciok");
  }
  run(cmds, done, onLine) {
    return new Promise((resolve, reject) => {
      if (this.dead) return reject(new Error(this.dead));
      this.job = { resolve, reject, done, onLine }; this.watch();
      for (const c of cmds) this.w.postMessage(c);
    });
  }
  line(l) {
    const j = this.job;
    if (!j) return;
    this.watch();
    j.onLine?.(l);
    if (j.done(l)) { clearTimeout(this.timer); this.job = null; j.resolve(l); }
  }
  watch() { clearTimeout(this.timer); if (this.quiet) this.timer = setTimeout(() => this.job && this.stop("引擎沒有回應"), this.quiet); }
  /** 回傳 {cp|mate, pv[]}，分數為走棋方視角。two：連次佳走法一起算，放在 second */
  analyse(fen, depth, two) {
    const task = this.queue.then(async () => {
      await this.ready;
      const best = { cp: 0, mate: null, pv: [] }, second = { cp: 0, mate: null, pv: [] };
      if (two) this.w.postMessage("setoption name MultiPV value 2");
      await this.run([`position fen ${fen}`, `go depth ${depth}`], l => l.startsWith("bestmove"), l => {
        const m = l.match(/^info .*?score (cp|mate) (-?\d+)(?!.*(?:lowerbound|upperbound)).*? pv (.+)$/);
        if (!m) return;
        const out = / multipv 2 /.test(l) ? second : best;
        if (m[1] === "cp") { out.cp = +m[2]; out.mate = null; } else out.mate = +m[2];
        out.pv = m[3].trim().split(" ");
      });
      if (two) { this.w.postMessage("setoption name MultiPV value 1"); if (second.pv.length) best.second = second; }
      return best;
    });
    this.queue = task.catch(() => {});
    return task;
  }
  /** 清掉上一盤留下的計算，同一盤每次算出來才會一樣 */
  fresh() { this.queue = this.queue.then(async () => { await this.ready; this.w.postMessage("ucinewgame"); }).catch(() => {}); }
  stop(why = "已停止") { clearTimeout(this.timer); this.w.terminate(); this.dead = why; this.job?.reject(new Error(this.dead)); this.job = null; }
}
