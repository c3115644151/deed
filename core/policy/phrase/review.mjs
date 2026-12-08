// policy/phrase/review: 段审那几句——清单在身上、还没有结论、清单旧了要另出一份。
//
// 这几句原来都指着面板那一下（审查必须经过人点头）。第 42 版起 agent 自己判断：
// 条件满足就出清单，条件不够就去问人——所以这里指的是命令，并且说清它该不该问。
export const missingFresh = (seat) => ({
  who: "reviewer",
  what: "写结论",
  text: `${seat.segment.id} 的清单与结论文件已发出：${seat.brief}（共 ${seat.total} 条，均已交付）。把结论写进同名 -answer.md，再运行 deed review --segment ${seat.segment.id} --submit`,
  command: `deed review --segment ${seat.segment.id} --submit`,
});



