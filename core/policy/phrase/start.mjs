// policy/phrase/start: 还没有聚焦的档案 / 还没有段。两句都是「先写进账本」，不是「先想清楚」。
export const begin = () => ({
  who: "agent",
  what: "开档案",
  text: "这个工作区没有聚焦的档案：开一份新的（deed open），或者把焦点指回已有的那一份（deed sessions 看有哪些）",
  command: "deed open",
});


export const openSegmentSay = () => ({
  who: "agent",
  what: "开段",
  text: "范围说完就在清单里写第一条任务：deed plan 出草稿，写清标准，改完 deed submit；段跟着条目开出来",
  command: `deed plan`,
});
