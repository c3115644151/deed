// policy/review/gate: 这一段该不该审、此刻有没有可判的东西。审查能不能开始只有这里说得算。
import { tasksIn } from "../task.mjs";
import { settledSince } from "./settled-result.mjs";
import { reviewOf } from "./verdict.mjs";
import { limitsOf } from "./scale.mjs";
import { taskNeedsReview } from "./task-needs.mjs";


// 这一段此刻有没有可判的东西：一条交付都没有、也没有在案结论时，出清单只是让审查者
// 去读"这一段什么也没做"。以前这里只数条目数，于是三条放弃的段也起了一次审查。
// 已经有结论在案的段不算：打回之后条目被放弃，那一份结论仍要落回来（它要记下"点名的那条
// 改主意不做了"）——没有结论，这一段关不掉。
export const reviewable = (session, segment) => {
  if (!segment) return false;
  const tasks = tasksIn(session, segment);
  const judged = (session.reviews ?? []).some((one) => one.segment === segment.id && one.voidedAt === null);
  return judged || tasks.some((one) => one.status === "done" || one.status === "accepted");
};


// 有活、可一条交付都没有（条目全放弃了/全退回）：没有可判的东西，它的结局是封存。
// 刚开的那一段不算——它还没有条目，正在收活；两者都不是「缺一份清单」。
export const emptySegment = (session, segment) => {
  if (!segment) return false;
  const tasks = tasksIn(session, segment);
  return tasks.length > 0 && !reviewable(session, segment) && tasks.every((one) => one.status !== "todo");
};


export function needsReview(config, session, segment) {
  // 封存是账本上已经做出的决定：这一段按当时的事实不用审。后来把审查设置写细了，
  // 也不回头改写它——否则一次收紧就能把关闭过的段重新算成"少一份结论"，
  // 而签收只能对着旧账本上那句「没经过审查」自相矛盾。
  if (segment?.sealedBy && segment.closedAt) return false;
  const tasks = tasksIn(session, segment);
  if (tasks.length === 0) return false;
  // 一个段走过几轮之后，大部分条目早就判过、之后也没动过——它们不会再进下一份清单。
  // 判断"这一段要不要审"要按**这一份清单真要判的**来算：沿用的一律不算，否则一段
  // 只要有过一次要审的交付，它永远都要审，"判过的不再判"这件事就白写了。
  // 沿用只在"这一段还有一份在案结论"时成立：结论被后一份顶掉、或者被期审点名重开，
  // 这一段的每一条都要重新过一遍——那时沿用就是拿一份不存在的结论放行。
  const standing = reviewOf(session, segment);
  const kept = standing && standing.verdict === "pass";
  const fresh = kept ? tasks.filter((task) => settledSince(session, task) === null) : tasks;
  if (fresh.length === 0) return false;
  const policies = {
    required: config?.review?.required ?? [],
    exempt: config?.review?.exempt ?? [],
    limits: limitsOf(config),
  };
  return fresh.some((task) => taskNeedsReview(task, policies));
}
