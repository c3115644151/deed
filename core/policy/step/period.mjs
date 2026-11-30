// policy/step/period: 段都关了——还没人判这一期做成的样子时，下一步是期审，不是签收。
import { lastPeriodBrief, needsPeriodReview, periodFresh, periodState } from "../period.mjs";


export const periodSeat = (session, segment) => {
  if (segment.closedAt === null || !needsPeriodReview(session)) return null;
  const state = periodState(session);
  if (state === "pass") return null;
  // 交出去的是**路径**：seat 里放整份记录，屏上就会印出 [object Object]（从前就是这样）。
  if (periodFresh(session)) return { kind: "period-verdict", session, brief: lastPeriodBrief(session)?.brief ?? "" };
  if (state === "stale") return { kind: "period-restart", session };
  if (state === "fail") return { kind: "period-fail", session };
  return { kind: "period-start", session };
};
