// events/roadmap/set: 整体计划的目标句——跨期的那个大目标，期只在这之下的某一段里工作。
import { need } from "../shape.mjs";
import { late } from "./shape.mjs";

export const VALIDATE = {
  "roadmap.set": (ev, meaning) => {
    late(ev, meaning, "roadmap.set");
    need(ev, "goal");
    need(ev, "by");
    if (String(ev.goal).trim() === "") throw new Error("整体计划的目标不能是空的");
    if (ev.why !== undefined && typeof ev.why !== "string") throw new Error("roadmap.set 的 why 要是一句话");
  },
};
