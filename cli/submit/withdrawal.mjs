// cli/submit/withdrawal.mjs
// 交过的一条又变回去了：撤回交付、延后。这份文件只回答这一个问题。
import { refuse } from "./refusal.mjs";

export const retractOrDefer = (ctx, item, task) => {
  const { one, by, undoOf } = ctx;
  if (task.status === "done") {
    if (!item.why) refuse(item.id + " 的勾去掉了，但没有写一行 理由：——撤回一条交付得说清为什么");
    const undoes = undoOf(task);
    ctx.specs.push({
      k: "task.undo", s: one.id, id: item.id, why: item.why, by,
      ...(undoes === null ? {} : { undoes }),
    });
    return;
  }
  if (item.later) {
    if (task.status === "deferred") return;
    ctx.specs.push({ k: "task.defer", s: one.id, id: item.id, why: item.later });
  }
};
