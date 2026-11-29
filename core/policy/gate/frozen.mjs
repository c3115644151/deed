// policy/gate/frozen：审查期间的冻结——哪些行此刻不许落。
//
// 它管的是「手上那份清单里列的条目」：审查者正在读的字节不许在他眼下换掉，
// 别的条目照收（它们进的是下一份清单）。三句话本身在 policy/phrase/segment；这里只决定用哪一句。
import { noway } from "../../facts/errors.mjs";
import { currentSession, sessionById } from "../session.mjs";
import { queuedRefusal } from "./queued.mjs";
import { onTheSheet } from "../../facts/sheet.mjs";
import { awaitingJudgement } from "../../facts/review.mjs";
import { frozenUntilJudgement, underReview, underReviewKeep } from "../phrase/segment.mjs";

// 三句话按「这一段此刻是什么样子」查表，不再在判断里堆三目。
const SAY = {
  waiting: frozenUntilJudgement,
  reviewing: underReview,
  undoing: underReviewKeep,
};

// 这一行要不要拒、拒的话念哪一句。不收这条活、或不在手上那份清单里，就放它过去。
const refusalOf = (ev, session, task, home) => {
  const queued = queuedRefusal(task, home, session);
  if (queued) return queued;
  if (!onTheSheet(session, task.segment, task.id)) return null;
  const waiting = awaitingJudgement(session, home);
  return SAY[waiting ? "waiting" : ev.k === "task.done" ? "reviewing" : "undoing"](task.segment);
};

// 只盯「交付」与「撤回一条交付」：别的行不动审查者手上的字节。
const watched = (ev) => ev.k === "task.done" || ev.k === "task.undo";
const undoOfNothing = (ev, task) => ev.k === "task.undo" && task.status !== "done" && task.status !== "accepted";

export const frozenRefusal = (doc, evs) => {
  for (const ev of evs) {
    if (!watched(ev)) continue;
    const session = ev.s ? sessionById(doc, ev.s) : currentSession(doc);
    const task = session?.tasks.find((one) => one.id === ev.id);
    if (!task || undoOfNothing(ev, task)) continue;
    const home = session.segments.find((one) => one.id === task.segment);
    const said = refusalOf(ev, session, task, home);
    if (said) noway(said, "not-now");
  }
};
