// policy/phrase/start: 还没有聚焦的档案 / 还没有段。两句都是「先写进账本」，不是「先想清楚」。
export const begin = (seat = {}) => {
  const phase = seat.roadmap?.active ?? null;
  return {
    who: "agent",
    what: "开档案",
    // 旧写法（deed sessions / deed focus）已经并进 deed session：句子给的必须是能敲的那一个。
    text: phase
      ? "整体计划 · 计划段 " + phase + " 还在进行；开一期继续它（deed session 列出已有档案）"
      : "这个工作区没有聚焦的档案。deed open 开一份新的；deed session 列出已有档案，deed session S01 指定其中一份",
    command: phase ? "deed open --phase " + phase : "deed open",
  };
};


export const needGoal = () => ({
  who: "agent",
  what: "写目标",
  text: "还在讨论域，目标句还没写：先和用户说清这一期要做成什么，写一句能被判成过去了的话；目标成立之前不会开段。",
  command: `deed goal "…"`,
});


// 一条命令走到黑：清单还没有时 submit 自己写一份草稿，再让人照文件头写第一条。
// 从前这里给的是 deed plan，而清单已存在时 plan 直接拒——系统叫人敲的命令敲不通。
export const openSegmentSay = () => ({
  who: "agent",
  what: "开段",
  text: "目标句成立。新增第一条：deed task add \"标题\" --criteria '期望：<命令> => <要看到的话>'——领号、开段一次做完；改清单再 submit 也行",
  command: `deed task add "标题" --criteria '期望：<命令> => <要看到的话>'`,
});
