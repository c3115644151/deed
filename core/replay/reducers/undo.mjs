// work 域（三）：撤回。一条活从「做完了」回到桌面——撤一条交付、撤一条放弃/延后、
// 撤一条「改到下一段」。它与交付住在同一个域，但回答的是反方向的那件事，所以分开一片。
// 纯重放：doc 与 ev 进，改 doc；不读盘、不看时钟。
import { roster } from "../../facts/session-state.mjs";

import { markUndone, moveTo, reviveToTodo } from "../../facts/task-state.mjs";

import { noway } from "../../facts/errors.mjs";

import { sessionOf } from "../../facts/session-of.mjs";

import { editable } from "../../facts/segment.mjs";

import { taskOf, rederive } from "../../facts/task.mjs";

export const UNDO_HANDLERS = {
  "task.undo": (doc, ev) => {        const session = sessionOf(doc, ev);
        const task = taskOf(session, ev.id);
        // 已关的段里也能撤回：撤回把这条活重新挂上，段跟着开（facts/segment.mjs 的 settleSegments）。
        editable(session, task, { fate: true });
        // 撤回放弃、撤回一条改到下一段不改这里的字节，是记录层面的事；撤回一条交付会换掉
        // 审查者手上的文件——那一半拦在写的一侧。
        // 撤回也可以是撤回一条放弃/延后：账本只追加，撤的是它此刻的效力，不是那一行
        // 记录。放弃错了却只能新开一条，等于让账本里的错口径一直挂着，而新开的那条
        // 与旧的说的又是同一件事（事件含义第 15 版）。
        if (task.status === "dropped" || task.status === "deferred") {
          task.revived.push({ from: task.status, why: ev.why, by: ev.by ?? "agent", at: ev.at });
          reviveToTodo(task, ev.at);
          return;
        }
        // 撤回也可以是撤回一条「改到下一段」：段不是排期工具，把活挪进下一段只该发生在
        // 「这一段要送审了」那一刻。挪错了得能挪回来，否则账本里会留下一个只为计划而生
        // 的段，而计划不是事实（事件含义第 16 版）。
        if (task.status === "todo" && task.evidence.length === 0 && (task.undone ?? []).length === 0) {
          const where = session.segments.findIndex((one) => one.id === task.segment);
          const before = where > 0 ? session.segments[where - 1] : null;
          const left = session.segments[where] ?? null;
          if (before && left === session.segments[session.segments.length - 1]) {
            moveTo(task, before.id, ev.at);
            // 它走空的那一段是个只剩计划的地方：自己开出来的段由条目生出来，条目回来了，
            // 段也就不该在（清单里排过的那一段留着，它是账本上写下的计划）。
            if (left.plannedAt === null && !session.tasks.some((one) => one.segment === left.id))
              roster(session).dropSegment(left);
            return;
          }
        }
        const last = task.evidence[task.evidence.length - 1];
        if (!last) noway("条目 " + task.id + " 没有可撤回的交付");
        task.evidence.pop();
        // 撤回的那条还带着它的批号：剩下同批的那条，数目不能因为撤回而变小。
        // 也带着它记下的内容：撤回之后账本里再没有那句话，而"它当时指着哪份字节"
        // 是别人复核这条撤回的唯一依据——不留，撤回就成了没法核对的一句话。
        task.undone.push({
          claim: last.claim,
          why: ev.why,
          by: ev.by ?? "agent",
          at: ev.at,
          batch: last.batch ?? null,
          undoes: ev.undoes ?? last.files ?? (last.path ? [{ path: last.path }] : []),
          changed: last.changed ?? [],
        });
        // 撤回的交付不再替这些字节说话：这一段碰过的路径与大小重新由还在的交付算。
        // 撤回之后这条活回到桌面：原领取人与范围都不再有效，要重新领。
        task.claim = null;
        task.owner = null;
        rederive(task);
        markUndone(task, ev.at);
        return;
  },
};
