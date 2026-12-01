// policy/gate/queued：清单预排的段只记条目——前面那段判过、关闭之后它才接过活。
//
// 它与冻结是两件事：冻结讲「在审的那一段」，这里讲「排在队里、还没轮到的那一段」。
import { takingSegment } from "../segment.mjs";
import { awaitingJudgement } from "../../facts/review.mjs";

// 「还没轮到」只有这一句：命令里说它、页面上写它，都说这一句。
export const notYet = (id, take) =>
  "段 " + id + " 还没轮到：现在收活的是 " + take + "，它关闭之后才轮到这一段";

// 清单预排的段只记条目：前面那段判过、关闭之后它才接过活。
// 一个例外：前面那段审查已经通过、只在等人判决——那一段的内容已经冻结，判决改不了
// 它里面的字节，所以后面那一段可以先做起来（做出来的活不依赖那句判决）。
// 判决不通过时这个例外自动消失：verdict 不是 pass，又回到「还没轮到」。
export const queuedRefusal = (task, home, session) => {
  const take = takingSegment(session);
  const planned = home && home.plannedAt !== null && home.closedAt === null;
  if (!planned || !take || take.id === home.id) return null;
  if (awaitingJudgement(session, take)) return null;
  return notYet(task.segment, take.id);
};
