// cli/session/base.mjs：所有 cli 模块都要用的四样——工作目录、比较两行是否同一份、时刻、拒绝一句话。
// 它们没有依赖，所以先有这一层，别的模块才不会为了一个 ROOT 反过来 import session.mjs（那会成环）。

export const ROOT = process.cwd();
export const sameJson = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
export const stamp = () => new Date().toISOString();

// 被拒这件事本身是个值：调用方要能分辨"被拒"与"程序坏了"。
export class Refused extends Error {
  constructor(message) {
    super(message);
    this.refused = true;
  }
}

export const reject = (message) => {
  console.error("deed: " + message);
  process.exitCode = 1;
};
