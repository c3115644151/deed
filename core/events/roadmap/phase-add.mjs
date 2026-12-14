// events/roadmap/phase-add: 加一个计划段——编号、标题、依赖；它的状态由挂在它下面的期算。
import { need } from "../shape.mjs";
import { PHASE_ID, idShape, late } from "./shape.mjs";

const stringList = (ev, field) => {
  const value = ev[field];
  if (value === undefined) return;
  if (!Array.isArray(value)) throw new Error("计划段的 " + field + " 要是数组：" + JSON.stringify(value));
  for (const one of value)
    if (typeof one !== "string" || one.trim() === "")
      throw new Error("计划段的 " + field + " 里只能是非空字符串：" + JSON.stringify(value));
};

export const VALIDATE = {
  "phase.add": (ev, meaning) => {
    late(ev, meaning, "phase.add");
    need(ev, "id");
    if (!PHASE_ID.test(String(ev.id))) throw new Error(idShape());
    for (const field of ["title", "by"]) need(ev, field);
    stringList(ev, "dependsOn");
    for (const dep of ev.dependsOn ?? [])
      if (!PHASE_ID.test(String(dep))) throw new Error(idShape("计划段依赖") + "：" + dep);
  },
};
