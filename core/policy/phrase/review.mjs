// policy/phrase/review: 段审的四句——结论旧了、清单在身上、还没有结论。
//
// 这三句原来都指着面板那一下（审查必须经过人点头）。第 42 版起 agent 自己判断：
// 条件满足就出清单，条件不够就去问人——所以这里指的是命令，并且说清它该不该问。
export const staleFresh = (seat) => ({
  who: "reviewer",
  what: "落结论",
  text: `${seat.segment.id} 的结论早于最后一次交付，新的一份清单已经交出去了：${seat.brief}`,
  command: `deed review --segment ${seat.segment.id} --verdict pass`,
});


export const staleRestart = (seat) => ({
  who: "agent",
  what: "重新开始审查",
  text: `${seat.segment.id} 的结论早于最后一次交付（它回答的是旧内容）：另出一份清单；拿不准就先问人`,
  command: `deed review --segment ${seat.segment.id}`,
});


export const missingFresh = (seat) => ({
  who: "reviewer",
  what: "落结论",
  text: `${seat.segment.id} 的清单与角色包已经交出去了：${seat.brief}（${seat.total} 条都交付了）`,
  command: `deed review --segment ${seat.segment.id} --verdict pass`,
});


export const missingStart = (seat) => ({
  who: "agent",
  what: "开始审查",
  text: `${seat.segment.id} 的 ${seat.total} 条都交付了，要一份独立结论：出清单（拿不准就先问人）`,
  command: `deed review --segment ${seat.segment.id}`,
});


export const missingRetry = (seat) => ({
  who: "agent",
  what: "重新开始审查",
  text: `${seat.segment.id} 的 ${seat.total} 条都交付了，要一份独立结论：另出一份清单（拿不准就先问人）`,
  command: `deed review --segment ${seat.segment.id}`,
});
