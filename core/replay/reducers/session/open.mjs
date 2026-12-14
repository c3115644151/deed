// replay/reducers/session/open: 开一份档案、把焦点指到它——一期从哪里开始，同时只有一份焦点。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
import { noway } from "../../../facts/errors.mjs";
import { newSession } from "../../../facts/session.mjs";
import { phaseById } from "../../../facts/roadmap.mjs";

export const HANDLERS = {
  // 开一份档案：编号来自行本身（调用方用 nextSessionId 取，账本给号），开出来就聚焦到它。
  "session.open": (doc, ev) => {
    if (doc.sessions.some((one) => one.id === ev.id)) noway(`会话 ${ev.id} 已经有了：编号不许撞车`);
    if (doc.roadmap) {
      if (!ev.phase) noway("整体计划需要一个计划段：开期要写 --phase P1");
      const phase = doc.roadmap.phases.find((one) => one.id === ev.phase);
      if (!phase) noway("整体计划里没有这个计划段：" + ev.phase);
      if (doc.roadmap.active && doc.roadmap.active !== ev.phase)
        noway("计划段 " + doc.roadmap.active + " 还在进行：先把它的期签收或搁下");
      for (const dep of phase.dependsOn ?? [])
        if (phaseById(doc.roadmap, dep)?.status !== "done")
          noway("计划段 " + ev.phase + " 还不能开始：依赖 " + dep + " 没有完成");
    } else if (ev.phase) {
      noway("这个工作区还没有整体计划：先 deed roadmap --goal \"…\"");
    }
    const session = newSession(doc, ev.at, typeof ev.own === "string" ? ev.own : null, ev.id, ev.phase ?? null);
    doc.focus = session.id;
    return;
  },
  // 焦点：同时只有一份。归档的档案被指到，它自己就变回活跃（状态是算出来的，不是写出来的）。
  "focus": (doc, ev) => {
    const found = doc.sessions.find((one) => one.id === ev.id);
    if (!found) noway(`账本里没有这个会话：${ev.id}`);
    doc.focus = found.id;
    return;
  },
};
