// policy/phrase/fail: 不合格仍在账本上那几句——点名阻塞、清单在身上、账本上已经没有可结的。
// 括号里那句「几条发现」是排版，不是判断：有才写。
const aside = (findings) => (findings > 0 ? `（${findings} 条发现）` : "");


export const failStuckDeferred = (seat) => ({
  who: "agent",
  what: "清结论",
  text: `${seat.segment.id} 审查不合格（${seat.review.by}）。${seat.gone.map((one) => one.id).join("、")} 已延后，需要先重新交付；无法交付就放弃并写明理由`,
  command: "deed plan",
});


export const failStuck = (seat) => ({
  who: "agent",
  what: "清结论",
  text: `${seat.segment.id} 审查不合格（${seat.review.by}）。${seat.stuck.map((one) => one.id).join("、")} 尚未重新交付${aside(seat.findings)}。重新交付；无法交付就放弃并写明理由`,
  command: "deed plan",
});


export const failFresh = (seat) => ({
  who: "reviewer",
  what: "写结论",
  text: `${seat.segment.id} 审查不合格（${seat.review.by}），新清单已发出：${seat.brief}。把结论写进同名 -answer.md，再运行 --submit`,
  command: `deed review --segment ${seat.segment.id} --submit`,
});


export const failNewPeriod = (seat) => ({
  who: "user",
  what: "开新一期",
  text: `${seat.segment.id} 审查不合格（${seat.review.by}），未点名需要重做的条目。这一期没有可结清的工作，就此结束；开新一期，把要补的内容写进去`,
  command: 'deed open --goal "把要补的做成什么"',
});


export const failDropped = (seat) => ({
  who: "agent",
  what: "重新开始审查",
  text:
    `${seat.segment.id} 审查不合格（${seat.review.by}），点名了 ${seat.gave.map((one) => one.id).join("、")}，这些条目已放弃。` +
    "需要一份新清单，判断放弃是否算结清",
  command: `deed review --segment ${seat.segment.id}`,
});


export const failRestart = (seat) => ({
  who: "agent",
  what: "重新开始审查",
  text: `${seat.segment.id} 审查不合格（${seat.review.by}）；被点名的条目已重新交付或放弃。` +
    "旧清单已作废，需要一份新清单重新判定",
  command: `deed review --segment ${seat.segment.id}`,
});
