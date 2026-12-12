// policy/phrase/roadmap: 整体计划还没有可以继续的期时，下一步的几句话。
export const phaseOpen = (seat) => ({
  who: "agent",
  what: "开期",
  text: "整体计划 · " + seat.phase.id + " · " + seat.phase.title + "；依赖都完成了，开一期继续它",
  command: "deed open --phase " + seat.phase.id + ' --goal "…"',
});

export const phasePlan = (seat) => ({
  who: "agent",
  what: "补下一计划段",
  text: "整体计划没有可开始的计划段：加一个计划段，给它一个标题",
  command:
    "deed phase add P" +
    ((seat.roadmap?.phases?.length ?? 0) + 1) +
    ' --title "…"',
});
