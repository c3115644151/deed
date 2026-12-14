// events/work-done/done: 一条交付本身——谁交的、凭的什么、属于哪一批、指着什么。
import { need } from "../shape.mjs";
import { filesShape } from "../work-bytes.mjs";
import { runShape } from "../work-run.mjs";
import { expectsShape } from "../work-expects.mjs";
import { pointsAt } from "./points.mjs";
import { batchShape, ckShape } from "./checkpoint.mjs";

export const VALIDATE = {
  "task.done": (ev, meaning) => {
    need(ev, "id");
    need(ev, "evidence");
    need(ev, "by");
    if (ev.owner !== undefined && (typeof ev.owner !== "string" || ev.owner.trim() === ""))
      throw new Error("task.done 的 owner 要写领走这条活的 worker 名");
    if (ev.changed !== undefined && !Array.isArray(ev.changed))
      throw new Error("task.done 的 changed 要是路径数组");
    batchShape(ev);
    ckShape(ev);
    runShape(ev);
    filesShape(ev);
    expectsShape(ev);
    // 含义第 38 版起：空交付不再是"一条说法"，而是一行读不过去的账。
    // 更早的行按它们写下的那版读——那时它就是能写下来的东西。
    if (meaning >= 38 && !pointsAt(ev))
      throw new Error(
        "task.done 什么也没指着：要有量到的改动（changed/files），或至少一条 expects（当场能跑出来的现象）",
      );
    return;
  },
};
