import { spawn } from "child_process";
export class SF { constructor() { this.p = spawn("node", ["sf.cjs"], { cwd: "/home/claude/bank/sf" }); this.b = ""; this.p.stdout.on("data", d => { this.b += d; let i; while ((i = this.b.indexOf("\n")) >= 0) { const l = this.b.slice(0, i).trim(); this.b = this.b.slice(i + 1); this.on?.(l); } }); this.s("uci"); }
  s(x) { this.p.stdin.write(x + "\n"); }
  go(fen, depth, n = 1) { return new Promise(r => { const out = []; this.on = l => { const m = l.match(/^info .*?multipv (\d+) score (cp|mate) (-?\d+)(?!.*(?:lowerbound|upperbound)).*? pv (.+)$/); if (m) out[m[1] - 1] = { cp: m[2] === "cp" ? +m[3] : 0, mate: m[2] === "mate" ? +m[3] : null, pv: m[4].trim().split(" ") }; if (l.startsWith("bestmove")) r(out); }; this.s(`setoption name MultiPV value ${n}`); this.s("position fen " + fen); this.s("go depth " + depth); }); }
  end() { this.s("quit"); this.p.kill(); } }
