// events/work-claim: 一条活由哪个 worker 领走、什么时候放开。
// 领与放都是账本事实：它们决定谁能交付，不写在对话里，也不靠进程自己记。
import { need } from "./shape.mjs";

export const KINDS = ["task.claim", "task.release"];

const pathShape = (ev) => {
  if (!Array.isArray(ev.paths) || ev.paths.length === 0)
    throw new Error("task.claim 要写允许碰的路径：paths 是非空数组");
  for (const one of ev.paths)
    if (typeof one !== "string" || one.trim() === "" || one.includes(".."))
      throw new Error("task.claim 的 paths 每项都要是相对工作区的路径：" + one);
};

export const VALIDATE = {
  "task.claim": (ev) => {
    need(ev, "id");
    need(ev, "worker");
    pathShape(ev);
  },
  "task.release": (ev) => {
    need(ev, "id");
    need(ev, "worker");
    need(ev, "why");
  },
};
