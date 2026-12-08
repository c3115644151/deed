// policy/review/gate: 这一段该不该审、此刻有没有可判的东西。审查能不能开始只有这里说得算。
import { tasksIn } from "../task.mjs";
import { settledSince } from "./settled-result.mjs";
import { reviewOf } from "./verdict.mjs";


// 这一段此刻有没有可判的东西：一条交付都没有、也没有记录在账本上结论时，出清单只是让审查者
// 去读"这一段什么也没做"。以前这里只数条目数，于是三条放弃的段也起了一次审查。
// 已经有结论记录在账本上的段不算：打回之后条目被放弃，那一份结论仍要落回来（它要记下"点名的那条
// 改主意不做了"）——没有结论，这一段关不掉。
export const reviewable = (session, segment) => {
  if (!segment) return false;
  const tasks = tasksIn(session, segment);
  const judged = (session.reviews ?? []).some((one) => one.segment === segment.id && one.voidedAt === null);
  return judged || tasks.some((one) => one.status === "done" || one.status === "accepted");
};


// 有活、可一条交付都没有（条目全放弃了/全退回）：没有可判的东西，跳过就行。
// 刚开的那一段不算——它还没有条目，正在接收交付；两者都不是「缺一份清单」。
export const emptySegment = (session, segment) => {
  if (!segment) return false;
  const tasks = tasksIn(session, segment);
  return tasks.length > 0 && !reviewable(session, segment) && tasks.every((one) => one.status !== "todo");
};
