// Stockfish.js 的 Web Worker 包裝
export class Engine {
  constructor() {
    this.w = new Worker(new URL("./sf.js", import.meta.url));
    this.w.onmessage = e => this.line(String(e.data));
    this.w.onerror = e => { e.preventDefault?.(); this.dead = e.message || "引擎載入失敗"; this.job?.reject(new Error(this.dead)); this.job = null; };
    this.queue = Promise.resolve();
    this.ready = this.run(["uci"], l => l === "uciok");
  }
  run(cmds, done, onLine) {
    return new Promise((resolve, reject) => {
      if (this.dead) return reject(new Error(this.dead));
      this.job = { resolve, reject, done, onLine };
      for (const c of cmds) this.w.postMessage(c);
    });
  }
  line(l) {
    const j = this.job;
    if (!j) return;
    j.onLine?.(l);
    if (j.done(l)) { this.job = null; j.resolve(l); }
  }
  /** 回傳 {cp|mate, pv[]}，分數為走棋方視角 */
  analyse(fen, depth) {
    const task = this.queue.then(async () => {
      await this.ready;
      const out = { cp: 0, mate: null, pv: [] };
      await this.run([`position fen ${fen}`, `go depth ${depth}`], l => l.startsWith("bestmove"), l => {
        const m = l.match(/^info .*?score (cp|mate) (-?\d+)(?!.*(?:lowerbound|upperbound)).*? pv (.+)$/);
        if (!m) return;
        if (m[1] === "cp") { out.cp = +m[2]; out.mate = null; } else out.mate = +m[2];
        out.pv = m[3].trim().split(" ");
      });
      return out;
    });
    this.queue = task.catch(() => {});
    return task;
  }
  stop() { this.w.terminate(); this.dead = "已停止"; this.job?.reject(new Error(this.dead)); this.job = null; }
}
