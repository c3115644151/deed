// cli/verbs/roadmap/json.mjs：给脚本的那一份——每条计划段四个字段，不多说一句。
import { phasesOf } from "../../../core/facts/roadmap.mjs";

export function roadmapJson(doc) {
  const roadmap = doc.roadmap;
  if (!roadmap) return null;
  return {
    goal: roadmap.goal?.text ?? null,
    active: roadmap.active,
    phases: phasesOf(roadmap).map((one) => ({
      id: one.id,
      title: one.title,
      dependsOn: one.dependsOn,
      status: one.status,
    })),
  };
}
