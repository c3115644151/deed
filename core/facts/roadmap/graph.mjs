// facts/roadmap/graph: 计划段这张图怎么查——按号取一段、它的标签，以及依赖成不成环。
// 纯函数：roadmap 进，值出；不读盘、不看时钟。
export const phasesOf = (roadmap) => roadmap?.phases ?? [];

export const phaseById = (roadmap, id) => (id ? phasesOf(roadmap).find((one) => one.id === id) ?? null : null);

export const activePhase = (roadmap) => phaseById(roadmap, roadmap?.active ?? null);

export const phaseLabel = (phase) => (phase ? phase.id + " · " + (phase.title ?? "未命名") : "—");

// 依赖不能成环：计划段图不是 DAG 时，"下一段"没有定义。
export const hasCycle = (roadmap) => {
  const state = new Map();
  const walk = (id) => {
    if (state.get(id) === "done") return false;
    if (state.get(id) === "walk") return true;
    state.set(id, "walk");
    for (const dep of phaseById(roadmap, id)?.dependsOn ?? []) {
      if (walk(dep)) return true;
    }
    state.set(id, "done");
    return false;
  };
  return phasesOf(roadmap).some((one) => walk(one.id));
};
