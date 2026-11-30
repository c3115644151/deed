// policy/phrase/period: 期审的四句——落期审结论、重新开始期审、结清点名的那几段、开始期审。
export const periodVerdict = (seat) => ({
  who: "reviewer",
  what: "落期审结论",
  text: seat.session.id + " 的期审清单交出去了、还没人回答：" + seat.brief + "（这一期 " + seat.session.segments.length + " 段都关了）",
  command: `deed review --all --verdict pass`,
});


export const periodRestart = (seat) => ({
  who: "agent",
  what: "重新开始期审",
  text: seat.session.id + " 的期审结论早于之后的段变动：那一次判的不是这一期现在的样子；另出一份期审清单（拿不准就先问人）",
  command: "deed review --all",
});


export const periodFail = (seat) => ({
  who: "agent",
  what: "再判一次这一期",
  text:
    seat.session.id + " 的期审不合格还在案：点名的段判过之后，要的是再判一次这一期做成的样子" +
    "（同一份期审结论不会自己变成 pass）；判不了就开新一期把要补的记进去",
  command: "deed review --all",
});


export const periodStart = (seat) => ({
  who: "agent",
  what: "开始期审",
  text: seat.session.id + " 的各段都关了（" + seat.session.segments.length + " 段）：出一份期审清单（拿不准就先问人）",
  command: "deed review --all",
});
