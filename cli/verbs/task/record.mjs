// cli/verbs/task/record.mjs：一条 task.done 事件怎么拼——谁交的、交了哪句话、动了哪些路径。
//
// 与 submit 那条路落的是同一条事件、同一批字段（那边在 cli/submit/delivery.mjs 里拼）：
// 字段差一个，账本上就看得出这条是谁写的。
import { targetSession, transact } from "../../session.mjs";

export const record = ({ flags, id, claim, worker, run, expects, checked, shot, range, changed, preDirty }) => {
  const { doc: after } = transact(flags, (doc) => {
    const now = targetSession(doc, flags);
    return {
      k: "task.done",
      s: now.id,
      id,
      evidence: claim,
      by: worker ?? "agent",
      ...(worker ? { owner: worker } : {}),
      ...(run ? { run } : {}),
      files: changed.map((path) => ({ path })),
      changed,
      ...(preDirty.length > 0 ? { preDirty } : {}),
      ...(expects.length > 0 ? { expects } : {}),
      ...(checked.length > 0 ? { checked } : {}),
      ck: { sha: shot.sha, ...range },
    };
  });
  return after;
};