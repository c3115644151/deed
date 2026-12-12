// events/roadmap: 整体计划——项目目标与计划段。
// 这些行不落在某一期上（s 是 null）：期是工作窗口，整体计划跨期。
// 计划段只是容器：有编号、标题、依赖；它的状态由挂在它下面的期算，不另写一条“完成”。
import { MEANING, meaningOf, need } from "./shape.mjs";

const PHASE_ID = /^P\d{1,}$/u;
const PHASE_FIELDS = ["title", "dependsOn"];

const late = (ev, meaning, kind) => {
  if (meaning < MEANING.roadmap)
    throw new Error(kind + " 是含义第 " + MEANING.roadmap + " 版才有的事件：v 要写 " + MEANING.roadmap);
};

const stringList = (ev, field) => {
  const value = ev[field];
  if (value === undefined) return;
  if (!Array.isArray(value)) throw new Error("计划段的 " + field + " 要是数组：" + JSON.stringify(value));
  for (const one of value)
    if (typeof one !== "string" || one.trim() === "")
      throw new Error("计划段的 " + field + " 里只能是非空字符串：" + JSON.stringify(value));
};

export const KINDS = ["roadmap.set", "phase.add", "phase.change"];

export const VALIDATE = {
  "roadmap.set": (ev, meaning) => {
    late(ev, meaning, "roadmap.set");
    need(ev, "goal");
    need(ev, "by");
    if (String(ev.goal).trim() === "") throw new Error("整体计划的目标不能是空的");
    if (ev.why !== undefined && typeof ev.why !== "string") throw new Error("roadmap.set 的 why 要是一句话");
  },
  "phase.add": (ev, meaning) => {
    late(ev, meaning, "phase.add");
    need(ev, "id");
    if (!PHASE_ID.test(String(ev.id))) throw new Error("计划段编号要写成 P1、P2 这样的形状");
    for (const field of ["title", "by"]) need(ev, field);
    stringList(ev, "dependsOn");
    for (const dep of ev.dependsOn ?? [])
      if (!PHASE_ID.test(String(dep))) throw new Error("计划段依赖要写成 P1、P2 这样的形状：" + dep);
  },
  "phase.change": (ev, meaning) => {
    late(ev, meaning, "phase.change");
    need(ev, "id");
    if (!PHASE_ID.test(String(ev.id))) throw new Error("计划段编号要写成 P1、P2 这样的形状");
    need(ev, "field");
    need(ev, "why");
    need(ev, "by");
    if (!PHASE_FIELDS.includes(ev.field))
      throw new Error("phase.change 的 field 只能是 " + PHASE_FIELDS.join(" / "));
    if (ev.field === "title") {
      if (typeof ev.to !== "string" || ev.to.trim() === "") throw new Error("phase.change 改 title 时 to 要是非空字符串");
    } else {
      if (!Array.isArray(ev.to)) throw new Error("phase.change 改 dependsOn 时 to 要是数组");
      for (const one of ev.to)
        if (typeof one !== "string" || one.trim() === "")
          throw new Error("phase.change 的 to 里只能是非空字符串");
      for (const dep of ev.to)
        if (!PHASE_ID.test(String(dep))) throw new Error("计划段依赖要写成 P1、P2 这样的形状：" + dep);
    }
  },
};
