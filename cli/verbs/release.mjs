import { taskOf } from "../../core/facts/task.mjs";
import { parse, guard, load, transact, targetSession, fail } from "../session.mjs";
import { workerOf } from "../session/claim.mjs";

// release: 把一条还没交的活放回桌面。领取与路径范围一起作废；
// 交付之后不需要释放（交付本身就把领取清掉了）。
export default function release(argv) {
  const { flags, words } = parse(argv, "release");
  const id = String(words[0] ?? "").trim();
  guard(() => {
    if (!id) fail("要指定放开哪一条：deed release T1 --why \"为什么\"");
    if (!flags.why) fail("放开要写一句为什么：--why \"…\"");
    const { doc } = load();
    const one = targetSession(doc, flags);
    const task = taskOf(one, id);
    const worker = workerOf(flags);
    if (!task.claim) fail("条目 " + id + " 还没有人领：没有可放开的");
    if (task.claim.worker !== worker)
      fail("条目 " + id + " 由 " + task.claim.worker + " 领走：" + worker + " 不能替他放开");
    transact(flags, () => ({ k: "task.release", s: one.id, id, worker, why: String(flags.why) }));
    console.log("放开 · " + id + " · " + worker + " · " + task.claim.paths.join("、"));
  });
}
