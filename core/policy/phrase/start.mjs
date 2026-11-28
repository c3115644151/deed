// policy/phrase/start: 还没有会话 / 还没有段。两句都是「先写进账本」，不是「先想清楚」。
export const begin = () => ({
  who: "agent",
  what: "记一轮",
  text: "这个工作区还没有在推进的会话；把这一轮谁说了什么写进账本（deed say 一句，会话自己开出来）",
  command: `deed say "…"`,
});


export const openSegmentSay = () => ({
  who: "agent",
  what: "开段",
  text: "范围说完就在清单里写第一条任务：deed plan 出草稿，写清标准，改完 deed submit；段跟着条目开出来",
  command: `deed plan`,
});
