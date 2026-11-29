// policy/review/settled：哪些清单已经有结局——有人答了（review.log / verdict.pass），或者被撤回了。
//
// 「有人在判」是宿主插件用来避免同时起两个审查者的那条规则；一份被撤回的清单不是任何人在判的东西，
// 它要是一直算在「在判」里，此后该审的段就一律被挡住——撤回是允许的动作，不该把工作区锁死。
// 三种收场放一处，读账本尾巴的、重放整本的都问这里，别各写一份。
export const SETTLING_KINDS = new Set(["review.log", "verdict.pass", "review.withdraw"]);

// 有结局的清单路径（去重，保持出现顺序）。
export const settledBriefs = (events) => {
  const seen = new Set();
  for (const ev of events) {
    if (!ev || !SETTLING_KINDS.has(ev.k) || !ev.brief) continue;
    seen.add(ev.brief);
  }
  return [...seen];
};
