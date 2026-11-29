// policy/gate/queued：清单预排的段只记条目——前面那段判过、关闭之后它才接过活。
//
// 它与冻结是两件事：冻结讲「在审的那一段」，这里讲「排在队里、还没轮到的那一段」。
import { takingSegment } from "../segment.mjs";

// 清单预排的段只记条目：前面那段判过、关闭之后它才接过活。
export const queuedRefusal = (task, home, session) => {
  const take = takingSegment(session);
  const planned = home && home.plannedAt !== null && home.closedAt === null;
  if (!planned || !take || take.id === home.id) return null;
  return task.segment + " 还没轮到（现在收活的是 " + take.id + "）：清单预排的那一段只记条目，前面这段判过、关闭之后它才接过活";
};
