// policy/gate/queued：清单预排的段只记条目——前面那段判过、关闭之后它才接过活。
//
// 它与冻结是两件事：冻结讲「在审的那一段」，这里讲「排在队里、还没轮到的那一段」。
import { takingSegment } from "../segment.mjs";

// 「还没轮到」只有这一句：命令里说它、页面上写它，都说这一句。
export const notYet = (id, take) =>
  "段 " + id + " 排队中：现在接收交付的是 " + take + "；它关闭之后，这一段才开始接收交付";

// 清单预排的段只记条目：前面那段判过、关闭之后它才接过活。
// 这一期的目的是「段可预排、不可跨段执行」；「前一段等结论时下一段可以先做」那条
// 与它直接冲突（期审判过这一条，见 S03-period-12012333.md 第 1 条发现），撤回到这里。
export const queuedRefusal = (task, home, session) => {
  const take = takingSegment(session);
  const planned = home && home.plannedAt !== null && home.closedAt === null;
  if (!planned || !take || take.id === home.id) return null;
  return notYet(task.segment, take.id);
};
