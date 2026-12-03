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
  "too-early", // 顺序不对（还没审查就落结论、还有没交付的条目）
  "too-many", // 一次要给的不止一条（一次交两条活，改动归属分不出来）
];

// 这条规矩住在哪个文件：从调用栈里取第一帧不在本文件里的位置。
// 「哪道闸在咬人」原来只有类别（not-now…），类别不是位置——同一个 not-now 可能来自
// 冻结、排队、已关闭三种闸。位置是稳定的（mjs 路径 + 行号），改文案它不变。
const SITE = /([^\s()]+\.mjs):(\d+):\d+/u;
const siteOf = (stack) => {
  for (const line of String(stack ?? "").split("\n").slice(1)) {
    const hit = SITE.exec(line);
    if (!hit) continue;
    const file = hit[1].replace(/\\/gu, "/");
    if (file.endsWith("core/facts/errors.mjs")) continue;
    const cut = /((?:core|lib|cli|board|adapters)\/(?:[^/]+\/)*[^/]+\.mjs)$/u.exec(file);
    return (cut ? cut[1] : file) + ":" + hit[2];
  }
  return null;
};

export class Refusal extends Error {
  constructor(code, message, site = null) {
    super(message);
    this.name = "Refusal";
    this.code = CODES.includes(code) ? code : "not-now";
    // 规矩在哪儿：观测层拿它答「哪道闸在咬人」，屏幕上的话只给人看。
    this.site = site ?? siteOf(new Error().stack);
  }
}

// 重放的唯一出口。code 可选：不写就是「状态不允许」，因为九成的拒绝是这一类。
export const noway = (message, code = "not-now") => {
  throw new Refusal(code, message);
};
