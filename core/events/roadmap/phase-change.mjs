// events/roadmap/phase-change: 改一个计划段——只改标题或依赖，改什么都要写为什么、谁改的。
import { need } from "../shape.mjs";
import { PHASE_FIELDS, PHASE_ID, idShape, late } from "./shape.mjs";

export const VALIDATE = {
  "phase.change": (ev, meaning) => {
    late(ev, meaning, "phase.change");
    need(ev, "id");
    if (!PHASE_ID.test(String(ev.id))) throw new Error(idShape());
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
