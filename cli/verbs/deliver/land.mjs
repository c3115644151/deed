// cli/verbs/deliver/land.mjs：记账那一笔与三行回执——谁交的、动了哪些路径、干了什么、范围从哪起步。
import { taskOf } from "../../../core/facts/task.mjs";
import { fail, targetSession, transact } from "../../session.mjs";
import { sayRun } from "../../submit/run.mjs";

export default function land({ flags, id, worker, snap, range, changed, checked, observed, earlierRun }) {
  const { ev } = transact(flags, (doc0) => {
    const now = targetSession(doc0, flags);
    const current = taskOf(now, id);
    if (!current.claim || current.claim.worker !== worker)
      fail("条目 " + id + " 的领取已经变了：重新 deed claim 再来交");
    return {
      k: "task.done",
      s: now.id,
      id,
      evidence: String(flags.claim),
      by: worker,
      owner: worker,
      ...(observed
        ? {
            run: {
              command: observed.command,
              exit: observed.exit,
              tests: observed.tests,
              pass: observed.pass,
              fail: observed.fail,
              fingerprint: observed.fingerprint,
              at: observed.at,
              ...(Number(observed.expectExit ?? 0) !== 0 ? { expectExit: observed.expectExit } : {}),
              ...(observed.at === earlierRun?.at ? { reused: true } : {}),
            },
          }
        : {}),
      files: changed.map((one) => ({ path: one })),
      changed,
      ...(checked.length > 0 ? { checked } : {}),
      ck: { sha: snap.sha, ...range },
    };
  });
  console.log("交付 · " + id + " · " + worker + " · " + (changed.length ? changed.join("、") + "（deed diff " + id + " 看逐行）" : "没有改动字节"));
  // 当场跑了什么、退出几比几：纸上说「核过了」而没有那一行，读的人只能信或不信。
  sayRun(observed, { reused: observed !== null && observed.at === earlierRun?.at });
  console.log("  范围 · " + ev.ck.sha.slice(0, 7));
}
