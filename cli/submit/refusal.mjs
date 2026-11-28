// cli/submit/refusal.mjs
// 落不下去时怎么停。这份文件只回答一个问题：规则在 build 中途说不的时候，
// 那句话怎么交出去。

// 拒绝的哨兵：只在 build 之内抛出，planEvents 一定接得住。不带 refused 标记——
// 万一漏出去，guard 会把它当成意外（印一行、非零退出），而不是当成已被拒绝而静默收下。
export class PlanRefused {
  constructor(message) {
    this.message = message;
  }
}
export const refuse = (message) => {
  throw new PlanRefused(message);
};
