// cli/verbs/delegate/candidates.mjs：这一段里哪些活能交给 worker——指名的按号取，没指名的取没领的。
import { notYet } from "../../../core/policy/gate/queued.mjs";
import { split } from "../../session/look.mjs";
import { fail } from "../../session.mjs";
import { rowOf } from "./shared.mjs";

export default function choose(session, take, flags) {
  const ids = split(flags.task);
  const chosen = ids.length
    ? ids.map((id) => {
        const task = session.tasks.find((one) => one.id === id);
        if (!task) fail("账本里没有条目：" + id);
        return task;
      })
    : session.tasks.filter((one) => one.status === "todo" && !one.claim && take && one.segment === take.id);
  if (ids.length > 0) {
    if (!take) fail("现在没有接收交付的段：任务包只能绑定当前那一段；先 deed plan/submit 开一段");
    for (const task of chosen) {
      if (task.status !== "todo") fail("条目 " + task.id + " 不在未做状态（" + task.status + "）：不能派");
      if (task.claim) fail("条目 " + task.id + " 已经由 " + task.claim.worker + " 领走：不能再派");
      if (task.segment !== take.id) {
        const home = session.segments.find((one) => one.id === task.segment);
        fail(
          home && home.plannedAt !== null
            ? notYet(task.segment, take.id)
            : "条目 " + task.id + " 在段 " + task.segment + "，当前接收交付的是 " + take.id + "：任务包不能跨段",
        );
      }
    }
  }
  return chosen.map((task) => rowOf(session, task));
}
