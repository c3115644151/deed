// policy/phrase/period: 期审的四句——落期审结论、重新开始期审、结清点名的那几段、开始期审。
export const periodVerdict = (seat) => ({
  who: "reviewer",
  what: "落期审结论",
  text: seat.session.id + " 的期审清单交出去了、还没人回答：" + seat.brief + "（这一期 " + seat.session.segments.length + " 段都关了）",
  command: `deed review --all --verdict pass`,
});


export const periodRestart = (seat) => ({
  who: "user",
  what: "重新开始期审",
  text: seat.session.id + " 的期审结论早于之后的段变动：那一次判的不是这一期现在的样子；面板上「开始期审」按下去才出清单",
  command: "deed panel",
});


export const periodFail = (seat) => ({
  who: "agent",
  what: "结清期审点名的那几段",
  text: seat.session.id + " 的期审不合格还在案：点名的段判过才能签收；判不了就开新一期把要补的记进去",
  command: `deed state`,
});


export const periodStart = (seat) => ({
  who: "user",
  what: "开始期审",
  text: seat.session.id + " 的各段都关了（" + seat.session.segments.length + " 段）：面板上「开始期审」按下去，才出一份期审清单",
  command: "deed panel",
});
