// facts/errors: 重放遇到「这一行会让文档变成不可能的样子」时，唯一的那一句「不许」。
// 它抛异常，调用方在记账之前重放一遍，于是被拒的动作从未落到账本上。
//
// 为什么带一个码：屏幕上的那句话是给人读的，码是给观测层读的。
// 只有一句话时，「哪道闸在咬人」答不出来——同一个用户被拒十次，和十个用户各被拒一次，看起来一样。
// 码是稳定的短词（kebab），不随文案改；码少而准比码多有用。
export const CODES = [
  "not-now", // 现在的状态不允许（段已关闭、条目不在未做状态、还没轮到）
  "not-here", // 账本里没有那一样（会话、段、条目、议题、要点、结论）
  "twice", // 已经有过（同号重复、已经判过、已经答过）
  "malformed", // 写法不对（号写成 P1、时间倒退、字段形状）
  "too-early", // 顺序不对（先判决再审查、先封存再交付）
];

export class Refusal extends Error {
  constructor(code, message) {
    super(message);
    this.name = "Refusal";
    this.code = CODES.includes(code) ? code : "not-now";
  }
}

// 重放的唯一出口。code 可选：不写就是「状态不允许」，因为九成的拒绝是这一类。
export const noway = (message, code = "not-now") => {
  throw new Refusal(code, message);
};
