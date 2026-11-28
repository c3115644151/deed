// policy/phrase/topics: 议题的三下——确认成立、确认出口、按出口写进清单。
export const topicEstablish = (seat) => ({
  who: "user",
  what: "确认议题成立",
  text: `议题 ${seat.topic.id} · ${seat.topic.title} 已经统合成正文，等你确认它成立`,
  command: "deed panel",
});


export const topicRelease = (seat) => ({
  who: "user",
  what: "确认议题出口",
  text: `议题 ${seat.topic.id} · ${seat.topic.title} 已成立，等你确认它能不能出口为任务`,
  command: "deed panel",
});


export const topicExport = (seat) => ({
  who: "agent",
  what: "出口议题",
  text: `议题 ${seat.topic.id} · ${seat.topic.title} 已锁定出口：在清单里写它以哪些条目出口（deed plan），条目下写一行 来自：${seat.topic.id}`,
  command: "deed plan",
});
