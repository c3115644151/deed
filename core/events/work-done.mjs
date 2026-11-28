// events/work-done: 交付这一行本身——谁交的、凭的什么、属于哪一批；以及撤回、延后、放弃。
// 交付还要写下字节、命令与期望，那几段各答一个问题：见 work-bytes / work-run / work-expects。
import { need } from "./shape.mjs";
import { shaShape, bytesShape, filesShape } from "./work-bytes.mjs";
import { runShape } from "./work-run.mjs";
import { expectsShape } from "./work-expects.mjs";

export const KINDS = ["task.done","task.undo","task.defer","task.drop"];

export const VALIDATE = {
  "task.done": (ev, meaning) => {
      need(ev, "id");
      need(ev, "evidence");
      need(ev, "by");
      if (ev.changed !== undefined && !Array.isArray(ev.changed))
        throw new Error("task.done 的 changed 要是路径数组");
      shaShape(ev);
      bytesShape(ev);
      // 一批交付记的是这一批的时刻与几条：条数写进账本，撤回同批的一条之后
      // 清单仍说得出原本几条，而不是拿剩下的数现算。
      if (ev.batch !== undefined) {
        const one = ev.batch;
        if (!one || typeof one !== "object" || Array.isArray(one))
          throw new Error("task.done 的 batch 要是 {at, size}");
        if (typeof one.at !== "string" || !Number.isInteger(one.size) || one.size < 2)
          throw new Error("task.done 的 batch 要有 at 与不少于 2 的 size");
      }
      runShape(ev);
      filesShape(ev);
      expectsShape(ev);
      return;
  },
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
