// facts/roadmap: 跨期的整体计划——项目目标、计划段，以及计划段之间怎么接。
// 纯函数：roadmap 进，值出；不读盘、不看时钟。
// 按号取一段、看依赖成不成环这几件在 facts/roadmap/graph.mjs；这里答的是「这个计划现在走到哪」。
import { phaseById, phasesOf } from "./roadmap/graph.mjs";

export { activePhase, hasCycle, phaseById, phaseLabel, phasesOf } from "./roadmap/graph.mjs";

// 计划段是容器，不是第二层验收：它的状态由挂在它下面的期算出来。
// - 没有期：planned
// - 还有未关闭的期：active
// - 期都已关闭：done
// 一个计划段也可以被新开的期重新激活；所以“done”不是终态，只是此刻没有活。
export const settlePhases = (doc) => {
  const roadmap = doc.roadmap;
  if (!roadmap) return;
  let active = null;
  for (const phase of phasesOf(roadmap)) {
    const sessions = doc.sessions.filter((one) => one.phase === phase.id);
    const open = sessions.some((one) => !one.closedAt);
    phase.status = open ? "active" : sessions.length ? "done" : "planned";
    if (open && active === null) active = phase.id;
  }
  roadmap.active = active;
};

// 下一段：没有期的、依赖都完成、按加入顺序最早的那一段。
export const nextPhase = (roadmap) => {
  const phases = phasesOf(roadmap);
  return phases.find((one) => one.status === "planned" &&
    (one.dependsOn ?? []).every((dep) => phaseById(roadmap, dep)?.status === "done")) ?? null;
};
