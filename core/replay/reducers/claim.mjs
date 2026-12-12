// work 域（四）：领一条活与放开一条活。会话只有一份，执行者可以有多个；
// 这一片只回答「这条活此刻归谁、哪些路径归他」，不碰交付本身。
import { claimConflict, normalizeScope } from "../../facts/claim.mjs";
import { noway } from "../../facts/errors.mjs";
import { editable } from "../../facts/segment.mjs";
import { sessionOf } from "../../facts/session-of.mjs";
import { taskOf } from "../../facts/task.mjs";

const heldBy = (task, worker) => {
  if (!task.claim) noway("条目 " + task.id + " 还没有人领：先 deed claim " + task.id + " --paths \"…\"");
  if (task.claim.worker !== worker)
    noway("条目 " + task.id + " 由 " + task.claim.worker + " 领走：" + worker + " 不能替它交付或释放");
};

export const HANDLERS = {
  "task.claim": (doc, ev) => {
    const session = sessionOf(doc, ev);
    const task = taskOf(session, ev.id);
    editable(session, task);
    if (task.status !== "todo") noway("条目 " + task.id + " 不是未做状态（" + task.status + "）：不能领", "not-now");
    // 同一个 worker 再领一次 = 改范围：领到的是一段路径，不是一条活的所有权，
    // 干着活发现漏了目录，要能当场补进去（从前这里一律拒，代理人只能先 release 再领）。
    if (task.claim && task.claim.worker !== String(ev.worker))
      noway(
        "条目 " + task.id + " 已经由 " + task.claim.worker + " 领走：先 deed release " + task.id + " --why \"…\" 放回桌面，再领",
        "twice",
      );
    const conflict = claimConflict(session, ev.id, ev.paths);
    if (conflict) noway(conflict, "not-here");
    task.claim = {
      worker: String(ev.worker),
      paths: ev.paths.map((one) => normalizeScope(one)),
      at: ev.at,
    };
  },
  "task.release": (doc, ev) => {
    const session = sessionOf(doc, ev);
    const task = taskOf(session, ev.id);
    editable(session, task);
    if (task.status !== "todo") noway("条目 " + task.id + " 不是未做状态（" + task.status + "）：没有可释放的领取", "not-now");
    heldBy(task, String(ev.worker));
    task.claim = null;
  },
};
