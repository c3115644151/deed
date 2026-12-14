// cli/verbs/deliver/own.mjs：这一条能不能由他来交——没领、被别人领走、已不在未做状态、段已收，各一句拒绝。
// 拒绝里都带着能照抄的那条命令：读的人不用回文档里找格式。
import { taskOf } from "../../../core/facts/task.mjs";
import { segmentRefusal } from "../../../core/policy/claim.mjs";
import { fail } from "../../session.mjs";
import { workerOf } from "../../session/claim.mjs";

export default function own({ id, flags, one }) {
  const task = taskOf(one, id);
  if (!task.claim)
    fail(
      "条目 " + id + " 还没有人领：先 deed claim " + id + ' --worker <你的名字> --paths "…"' + "（名字也可以写在 DEED_WORKER 里；有多人才需要这一步）",
    );
  const worker = workerOf(flags);
  if (task.claim.worker !== worker)
    fail("条目 " + id + " 由 " + task.claim.worker + " 领走：" + worker + " 不能替他交付");
  if (task.status !== "todo" && task.status !== "done")
    fail("条目 " + id + " 不在未做状态（" + task.status + "）：不能交付");
  const segment = segmentRefusal(one, task);
  if (segment) fail(segment);
  return { task, worker };
}
