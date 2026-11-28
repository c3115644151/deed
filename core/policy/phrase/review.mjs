// policy/phrase/review: 段审的四句——结论旧了、清单在身上、还没有结论。
export const staleFresh = (seat) => ({
  who: "reviewer",
  what: "落结论",
  text: `${seat.segment.id} 的结论早于最后一次交付，新的一份清单已经交出去了：${seat.brief}`,
  command: `deed review --segment ${seat.segment.id} --verdict pass`,
});


export const staleRestart = (seat) => ({
  who: "user",
  what: "重新开始审查",
  text: `${seat.segment.id} 的结论早于最后一次交付（它回答的是旧内容）：面板上「开始审查」按下去才出下一份清单`,
  command: "deed panel",
});


export const missingFresh = (seat) => ({
  who: "reviewer",
  what: "落结论",
  text: `${seat.segment.id} 的清单与角色包已经交出去了：${seat.brief}（${seat.total} 条都交付了）`,
  command: `deed review --segment ${seat.segment.id} --verdict pass`,
});


export const missingStart = (seat) => ({
  who: "user",
  what: "开始审查",
  text: `${seat.segment.id} 的 ${seat.total} 条都交付了，要一份独立结论：面板上「开始审查」按下去才出清单`,
  command: "deed panel",
});


export const missingRetry = (seat) => ({
  who: "user",
  what: "重新开始审查",
  text: `${seat.segment.id} 的 ${seat.total} 条都交付了，要一份独立结论：面板上「开始审查」按下去才出清单`,
  command: "deed panel",
});
