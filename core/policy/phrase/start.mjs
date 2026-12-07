// policy/phrase/start: 还没有聚焦的档案 / 还没有段。两句都是「先写进账本」，不是「先想清楚」。
export const begin = () => ({
  who: "agent",
  what: "开档案",
  text: "这个工作区没有聚焦的档案。deed open 开一份新的；deed sessions 列出已有档案，deed focus <编号> 指定其中一份",
  command: "deed open",
});


export const openSegmentSay = () => ({
  who: "agent",
  what: "开段",
  text: "清单里还没有条目。deed plan 生成草稿；为每条写清标准，改完运行 deed submit 记账，段随条目建立",
  command: `deed plan`,
});
