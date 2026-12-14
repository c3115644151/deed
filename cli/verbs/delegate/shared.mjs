// cli/verbs/delegate/shared.mjs：派活那几条路共用的一小截——工作区是不是多人、用哪份档案、一条活印成什么样。
import { currentSession, sessionById } from "../../../core/mechanisms/executors/session.mjs";
import { fail } from "../../session.mjs";

// 单人推进的工作区不派活：一个人没有第二份上下文可以交出去。要派，先把它改成 team。
export const pick = (doc, flags) => {
  if (doc.config?.team === "solo")
    fail('这个工作区设的是单人推进：deed settings team team --why "为什么" 可以改成多 agent');
  const wanted = flags.session === undefined ? null : String(flags.session);
  if (wanted && !sessionById(doc, wanted)) fail("账本里没有这份档案：" + wanted);
  const session = wanted ? sessionById(doc, wanted) : currentSession(doc);
  if (!session) fail("现在没有聚焦的档案：deed open 开一份，或 --session S01");
  return session;
};

export const rowOf = (session, task) => ({
  id: task.id,
  session: session.id,
  segment: task.segment,
  title: task.title,
  criteria: task.criteria,
  status: task.status,
  claim: task.claim ? { worker: task.claim.worker, paths: task.claim.paths } : null,
});
