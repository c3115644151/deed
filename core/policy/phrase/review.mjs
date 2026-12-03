// policy/phrase/review: 段审那几句——清单在身上、还没有结论、清单旧了要另出一份。
//
// 这几句原来都指着面板那一下（审查必须经过人点头）。第 42 版起 agent 自己判断：
// 条件满足就出清单，条件不够就去问人——所以这里指的是命令，并且说清它该不该问。
export const missingFresh = (seat) => ({
  who: "reviewer",
  what: "落结论",
  text: `${seat.segment.id} 的清单、角色包与结论文件已经交出去了：${seat.brief}（${seat.total} 条都交付了）；结论写进同名 -answer.md，再 --submit`,
  command: `deed review --segment ${seat.segment.id} --submit`,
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
