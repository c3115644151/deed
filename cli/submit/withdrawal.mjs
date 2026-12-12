// cli/submit/withdrawal.mjs
// 交过的一条又变回去了：撤回交付、延后。这份文件只回答这一个问题。
import { refuse } from "./refusal.mjs";

export const retractOrDefer = (ctx, item, task) => {
  const { one, by, undoOf } = ctx;
  if (task.status === "done") {
    // 账本说交了、清单没勾：worker 走 deliver 时清单本来就不动（worker 不写清单）。
    // 这不是撤回——撤回要写一行 理由：，缺了它就不算一次撤回，只是清单落后于账本。
    // 从前这里一律拒，于是每交一条都撞一次「撤回」，照它改还会往账本里落一条假事件。
    if (!item.why) {
      ctx.said.push(item.id + " 在账本上已经交过，清单这一行没勾：按已交付算（要真撤回，把它改回 - [ ] 再写一行 理由：）");
      return;
    }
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
