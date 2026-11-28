// events/work-move: 一条活怎么换位置——先后、改到下一段、把那一挪收回来。
import { need } from "./shape.mjs";

export const KINDS = ["task.order","task.carry","task.uncarry"];

export const VALIDATE = {
  "task.order": (ev, meaning) => {
      need(ev, "id");
      if (!Number.isInteger(ev.order) || ev.order < 1)
        throw new Error("task.order 的 order 要是不小于 1 的整数：清单上写 先后：1");
      return;
  },
  "task.carry": (ev, meaning) => {
      need(ev, "id");
      return;
  },
  "task.uncarry": (ev, meaning) => {
      need(ev, "id");
      need(ev, "why");
      return;
  },
};
