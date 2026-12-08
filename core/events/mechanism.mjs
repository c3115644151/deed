// events/mechanism: 一条机制被安装、启用、停用、迁移。它是一等事实，不是设置投影。
import { need } from "./shape.mjs";

export const KINDS = ["mechanism.change"];

const ACTIONS = ["install", "enable", "disable", "uninstall", "migrate"];

export const VALIDATE = {
  "mechanism.change": (ev) => {
    need(ev, "id");
    need(ev, "action");
    need(ev, "why");
    need(ev, "by");
    if (!ACTIONS.includes(ev.action)) throw new Error("机制动作不认：" + ev.action);
    if (typeof ev.version !== "number" || ev.version < 1) throw new Error("机制版本要是正整数：" + ev.version);
  },
};
