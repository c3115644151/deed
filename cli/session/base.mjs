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

// DEED_ERROR_JSON=1 时拒绝也走 stdout 的一行 JSON：调用方（宿主、脚本、别的 agent）
// 不必去啃一句中文。stderr 仍然留一句人话——两个读者，两种形状，同一件事。
export const reject = (message, { code = null } = {}) => {
  if (process.env.DEED_ERROR_JSON === "1") {
    console.log(JSON.stringify({ ok: false, error: String(message), code }));
  }
  console.error("deed: " + message);
  process.exitCode = 1;
};
