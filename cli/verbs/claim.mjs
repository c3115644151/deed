import { claimConflict } from "../../core/facts/claim.mjs";
import { segmentRefusal } from "../../core/policy/claim.mjs";
import { taskOf } from "../../core/facts/task.mjs";
import { parse, guard, load, transact, targetSession, fail } from "../session.mjs";
import { pathsOf, workerOf } from "../session/claim.mjs";

// claim: 在一个会话里领一条活。会话不切给 worker；切的是这条活的执行权与路径范围。
export default function claim(argv) {
  const { flags, words } = parse(argv, "claim");
  const id = String(words[0] ?? "").trim();
  guard(() => {
    if (!id) fail("要指定领哪一条：deed claim T1 --paths \"core/a.mjs\"");
    const { doc } = load();
    const one = targetSession(doc, flags);
    const task = taskOf(one, id);
    const worker = workerOf(flags);
    const paths = pathsOf(flags);
    const conflict = claimConflict(one, id, paths);
    if (conflict) fail(conflict);
    const segment = segmentRefusal(one, task);
    if (segment) fail(segment);
    transact(flags, () => ({ k: "task.claim", s: one.id, id, worker, paths }));
    console.log("领取 · " + id + " · " + worker + " · " + paths.join("、"));
  });
}
