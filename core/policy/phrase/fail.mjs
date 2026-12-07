// policy/phrase/fail: 不合格还在案那几句——点名压着、清单在身上、账本上已经没有可结的。
// 括号里那句「几条发现」是排版，不是判断：有才写。
const aside = (findings) => (findings > 0 ? `（${findings} 条发现）` : "");


export const failStuckDeferred = (seat) => ({
  who: "agent",
  what: "清结论",
  text: `${seat.segment.id} 的不合格（${seat.review.by}）压着已经延后的 ${seat.gone.map((one) => one.id).join("、")}：先重新交付，交付不了就放弃并写理由`,
  command: "deed plan",
});


export const failStuck = (seat) => ({
  who: "agent",
  what: "清结论",
  text: `${seat.segment.id} 的不合格（${seat.review.by}）还压着：${seat.stuck.map((one) => one.id).join("、")} 没有重新交付${aside(seat.findings)}——重新交付，交付不了就放弃并写理由`,
  command: "deed plan",
});


export const failFresh = (seat) => ({
  who: "reviewer",
  what: "落结论",
  text: `${seat.segment.id} 的不合格（${seat.review.by}）还在案；新的一份清单已经交出去了：${seat.brief}；结论写进同名 -answer.md，再 --submit`,
  command: `deed review --segment ${seat.segment.id} --submit`,
});


export const failNewPeriod = (seat) => ({
  who: "user",
  what: "开新一期",
  text: `${seat.segment.id} 的不合格（${seat.review.by}）没有点名要重做的条目：没有可结清的东西，这一期到此为止——开新一期把要补的记进去`,
  command: 'deed open --goal "把要补的做成什么"',
});


export const failDropped = (seat) => ({
  who: "agent",
  what: "重新开始审查",
  text:
    `${seat.segment.id} 的不合格（${seat.review.by}）点名了 ${seat.gave.map((one) => one.id).join("、")}，它们改主意不做了：` +
    "要一份新清单去判放弃算不算结清（拿不准就先问人）",
  command: `deed review --segment ${seat.segment.id}`,
});


export const failRestart = (seat) => ({
  who: "agent",
  what: "重新开始审查",
  text: `${seat.segment.id} 的不合格（${seat.review.by}）还在案，被点名的已经重新交付或放弃：` +
    "旧清单已作废，要一份新的去判（拿不准就先问人）",
  command: `deed review --segment ${seat.segment.id}`,
});
