// replay/work/carry: 把没做完的条目改到下一段——以及把它拿回来。
import { roster } from "../../facts/session-state.mjs";
import { moveTo } from "../../facts/task-state.mjs";
import { meaningOf, MEANING } from "../../events/index.mjs";
import { noway } from "../../facts/errors.mjs";
import { sessionOf, taken } from "../../facts/session.mjs";
import { segmentById, segmentOf, nextSegment, nextOpen, settle, sealed, editable } from "../../facts/segment.mjs";
import { awaitingVerdict } from "../../facts/review.mjs";
import { taskOf, rederive, lastResultOf, settledSince } from "../../facts/task.mjs";
import { onTheSheet } from "../../facts/sheet.mjs";
import { awaitingJudgement } from "../../facts/review.mjs";

// 只在「这一段已经关了、下段还没开」的时候挪：挪进一个已经出过清单的段，那份清单当场过期。

export const CARRY_HANDLERS = {
  "task.carry": (doc, ev) => {        const session = sessionOf(doc, ev);
        const task = taskOf(session, ev.id);
        editable(session, task);

        if (task.status !== "todo")
          noway(`${task.id} 不是还没动手的条目（${task.status}）：只有没做的能改到下一段`);
        // 新的写法（含义第 24 版起）：目标是下一个还没关闭的段——清单排好的那个就是它。
        if (meaningOf(ev) >= MEANING.segmentsPlanned) {
          const at0 = session.segments.findIndex((one) => one.id === task.segment);
          const after = session.segments.slice(at0 + 1).find((one) => one.closedAt === null) ?? null;
          if (after) moveTo(task, after.id);
          else
            noway(
              task.id + " 已经在最末那一段 " + task.segment +
                " 里：改到下一段得先有下一段——在清单里加一节 ## 段，submit 时领号",
            );
        } else {
          // 旧行按当时那套读法逐字重放（那时"下一段"是个自己开出来的格子）：
          // 从它里面再改出去时原地不动，否则落进去，没有就开一个。
          const prep =
            session.segments
              .filter(
                (one) =>
                  one.closedAt === null &&
                  one.carried &&
                  !awaitingVerdict(session, one) &&
                  session.tasks.some((other) => other.segment === one.id),
              )
              .at(-1) ?? null;
          if (prep && prep.id === task.segment && meaningOf(ev) >= MEANING.carryOut) {
            const delivered = session.tasks.some(
              (one) => one.segment === task.segment && (one.status === "done" || one.status === "accepted" || one.status === "dropped"),
            );
            if (!delivered)
              noway(
                `${task.id} 已经在下一段 ${task.segment} 里，而这一段还没有交过的活：先在这一段做完，或者先交一条`,
              );
            prep.carried = false;
            moveTo(task, nextSegment(session, ev.at, true).id);
          } else if (prep) moveTo(task, prep.id);
          else moveTo(task, nextSegment(session, ev.at, true).id);
        }
        settle(session);
        return;
  },
  "task.uncarry": (doc, ev) => {
    const session = sessionOf(doc, ev);
    const task = taskOf(session, ev.id);
    editable(session, task);
    if (task.status !== "todo")
      noway(`${task.id} 不是还没动手的条目（${task.status}）：只有没做的能从下一段拿回来`);
    const take = session.segments.find((one) => one.closedAt === null && one.plannedAt === null) ?? null;
    const to = ev.to ? session.segments.find((one) => one.id === ev.to) : take;
    if (!to) noway(`${task.id} 要回到哪一段？现在没有收活的段`);
    if (to.closedAt !== null) noway(`${to.id} 已经封闭：条目回不去`);
    if (to.id === task.segment) noway(`${task.id} 已经在这一段（${to.id}）：没有可撤回的`);
    const from = task.segment;
    moveTo(task, to.id, ev.at);
    // 走了空的段跟着消失：一个只剩格子的"下一段"会让下一条新活落进谁也没打算做的段。
    const left = session.segments.find((one) => one.id === from);
    const used =
      session.tasks.some((one) => one.segment === from) ||
      (session.briefs ?? []).some((one) => (one.segment ?? null) === from) ||
      session.reviews.some((one) => one.segment === from);
    if (left && !used) roster(session).lessSegment(from);
  
  },
};
