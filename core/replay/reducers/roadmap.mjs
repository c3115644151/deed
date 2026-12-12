// replay/roadmap: 整体计划的事实。纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
// 计划段的状态不写进事件：它由挂在下面的期算（facts/roadmap.mjs 的 settlePhases）。
import { noway } from "../../facts/errors.mjs";
import { hasCycle, phaseById } from "../../facts/roadmap.mjs";

const text = (value) => String(value).trim();
const list = (value) => (Array.isArray(value) ? value.map((one) => String(one).trim()).filter(Boolean) : []);

export const HANDLERS = {
  "roadmap.set": (doc, ev) => {
    const goal = text(ev.goal);
    if (!doc.roadmap) {
      doc.roadmap = {
        goal: { text: goal, at: ev.at, by: ev.by ?? null },
        phases: [],
        active: null,
        changes: [],
      };
      return;
    }
    const from = doc.roadmap.goal?.text ?? null;
    doc.roadmap.goal = { text: goal, at: ev.at, by: ev.by ?? null };
    doc.roadmap.changes.push({
      at: ev.at,
      field: "goal",
      from,
      to: goal,
      why: ev.why ?? null,
      by: ev.by ?? null,
    });
  },
  "phase.add": (doc, ev) => {
    if (!doc.roadmap) noway("还没有整体计划：先 deed roadmap --goal " + JSON.stringify("…"));
    if (phaseById(doc.roadmap, ev.id)) noway("整体计划里已经有计划段 " + ev.id + "：编号不许撞车");
    for (const dep of list(ev.dependsOn)) {
      if (dep === ev.id) noway("计划段 " + ev.id + " 不能依赖自己");
      if (!phaseById(doc.roadmap, dep)) noway("计划段 " + ev.id + " 依赖的计划段还不存在：" + dep);
    }
    doc.roadmap.phases.push({
      id: ev.id,
      title: text(ev.title),
      dependsOn: list(ev.dependsOn),
      status: "planned",
      addedAt: ev.at,
      changes: [],
    });
    if (hasCycle(doc.roadmap)) noway("计划段依赖成环：" + ev.id);
  },
  "phase.change": (doc, ev) => {
    const phase = phaseById(doc.roadmap, ev.id);
    if (!phase) noway("整体计划里没有这个计划段：" + ev.id);
    const from = phase[ev.field];
    const to = ev.field === "dependsOn" ? list(ev.to) : text(ev.to);
    if (ev.field === "dependsOn")
      for (const dep of to) {
        if (dep === phase.id) noway("计划段 " + phase.id + " 不能依赖自己");
        if (!phaseById(doc.roadmap, dep)) noway("计划段 " + phase.id + " 依赖的计划段还不存在：" + dep);
      }
    phase[ev.field] = to;
    phase.changes.push({ at: ev.at, field: ev.field, from, to, why: text(ev.why), by: ev.by ?? null });
    if (hasCycle(doc.roadmap)) noway("计划段依赖成环：" + phase.id);
  },
};
