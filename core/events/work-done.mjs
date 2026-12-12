// events/work-done: 交付这一行本身——谁交的、凭的什么、属于哪一批；以及撤回、延后、放弃。
// 交付还要写下文件清单、命令与期望，那几段各答一个问题：见 work-bytes / work-run / work-expects。
// 字节数与内容指纹不写了：审查不判字节（见 core/policy/review/stands.mjs 的注释）。
import { need } from "./shape.mjs";
import { filesShape } from "./work-bytes.mjs";
import { runShape } from "./work-run.mjs";
import { expectsShape } from "./work-expects.mjs";

export const KINDS = ["task.done","task.undo","task.defer","task.drop"];

// 一条交付指着什么：量到的改动（改/删了文件），或一条当场能跑出来的现象（期望：命令 => 要看到的话）。
// 这句话从前只写在 cli/submit/delivery.mjs 里——只绑住了那一个写者：手写一行、或别的通道写出的
// 空交付，重放照收。现在这条规矩在这里，命令行那侧调同一个函数，只说人话。
export const pointsAt = (one) =>
  // 检查点：这一条的范围由两个 sha 之间量出来，交付自己不再需要「自述碰过什么」。
  Boolean(one?.ck?.sha) ||
  (Array.isArray(one?.files) && one.files.length > 0) ||
  (Array.isArray(one?.changed) && one.changed.length > 0) ||
  (Array.isArray(one?.expects) && one.expects.length > 0) ||
  // 早的交付记一个文件（path + digest），或者只记一次当场跑过的命令——两种都指着什么。
  Boolean(one?.path) ||
  Boolean(one?.run);

export const VALIDATE = {
  "task.done": (ev, meaning) => {
      need(ev, "id");
      need(ev, "evidence");
      need(ev, "by");
      if (ev.owner !== undefined && (typeof ev.owner !== "string" || ev.owner.trim() === ""))
        throw new Error("task.done 的 owner 要写领走这条活的 worker 名");
      if (ev.changed !== undefined && !Array.isArray(ev.changed))
        throw new Error("task.done 的 changed 要是路径数组");
      // 一批交付记的是这一批的时刻与几条：条数写进账本，撤回同批的一条之后
      // 清单仍说得出原本几条，而不是拿剩下的数现算。
      if (ev.batch !== undefined) {
        const one = ev.batch;
        if (!one || typeof one !== "object" || Array.isArray(one))
          throw new Error("task.done 的 batch 要是 {at, size}");
        if (typeof one.at !== "string" || !Number.isInteger(one.size) || one.size < 2)
          throw new Error("task.done 的 batch 要有 at 与不少于 2 的 size");
      }
      // 检查点：交付那一刻又拍了一次，两个 sha 之间就是这条条目的范围。
      // 旧行没有这一格，读成「没有范围」——不判它异常。
      if (ev.ck !== undefined) {
        const one = ev.ck;
        if (!one || typeof one !== "object" || Array.isArray(one) || typeof one.sha !== "string" || one.sha.length < 7)
          throw new Error("task.done 的 ck 要写 {\"sha\": \"…\", \"paths\": [...]}");
        if (one.paths !== undefined && !Array.isArray(one.paths)) throw new Error("task.done 的 ck.paths 要是路径数组");
        for (const key of ["adds", "dels"])
          if (one[key] !== undefined && !Number.isInteger(one[key])) throw new Error("task.done 的 ck." + key + " 要是整数");
      }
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
