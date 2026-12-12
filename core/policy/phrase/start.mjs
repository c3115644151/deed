// policy/phrase/start: 还没有聚焦的档案 / 还没有段。两句都是「先写进账本」，不是「先想清楚」。
export const begin = (seat = {}) => {
  const phase = seat.roadmap?.active ?? null;
  return {
    who: "agent",
    what: "开档案",
    text: phase
      ? "整体计划 · 计划段 " + phase + " 还在进行；开一期继续它（deed sessions 列出已有档案）"
      : "这个工作区没有聚焦的档案。deed open 开一份新的；deed sessions 列出已有档案，deed focus <编号> 指定其中一份",
    command: phase ? "deed open --phase " + phase : "deed open",
  };
};


export const needGoal = () => ({
  who: "agent",
  what: "写目标",
  text: "还在讨论域，目标句还没写：先和用户说清这一期要做成什么，写一句能被判成过去了的话；目标成立之前不会开段。",
  command: `deed goal "…"`,
});


export const openSegmentSay = () => ({
  who: "agent",
  what: "开段",
  text: "目标句成立。速记是否写了内容，deed state 会直说；要开始执行时，deed plan 写清单，deed submit 开段；计划文档可选、不写不挡动作。",
  command: `deed plan`,
});
