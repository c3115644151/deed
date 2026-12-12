// policy/step/roadmap: 整体计划这一层什么时候占「下一步」。
// 只在没有活跃期、或者一期刚关闭时出现：期还在跑时，下一步仍是期里的活。
import { nextPhase } from "../../facts/roadmap.mjs";

export const roadmapSeat = (doc) => {
  const roadmap = doc.roadmap;
  if (!roadmap || roadmap.active) return null;
  const next = nextPhase(roadmap);
  return next ? { kind: "phase-open", phase: next, roadmap } : { kind: "phase-plan", roadmap };
};
