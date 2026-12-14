// events/work-done/moves: 交付之后的三种收场——撤回、延后、放弃。
import { need } from "../shape.mjs";

export const VALIDATE = {
  "task.undo": (ev, meaning) => {
    need(ev, "id");
    need(ev, "why");
    // 撤的是哪份字节，撤的那一刻就得写下来：重放再去推，等于让后来的形状改口。
    if (ev.undoes !== undefined) {
      if (!Array.isArray(ev.undoes)) throw new Error("task.undo 的 undoes 要是数组");
      for (const one of ev.undoes) {
        if (!one || typeof one.path !== "string") throw new Error("task.undo 的 undoes 每一项都要有 path");
      }
    }
    return;
  },
  "task.defer": (ev, meaning) => {
  },
  "task.drop": (ev, meaning) => {
    need(ev, "id");
    need(ev, "why");
    return;
  },
};
