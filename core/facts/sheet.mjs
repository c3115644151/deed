// facts/sheet: 这一条在不在当前那份清单上——在审的那份、或等判决的那份。
// 清单外新加的条目不在这一问里：它们是下一份清单的事，不能把在案的结论挡死。
import { awaitingVerdict, awaitingJudgement } from "./review.mjs";

export const onTheSheet = (session, segmentId, taskId) => {
  const segment = session.segments.find((one) => one.id === segmentId);
  if (!segment) return false;
  if (awaitingVerdict(session, segment)) {
    const last = (session.briefs ?? []).filter((one) => one.scope === "segment" && one.segment === segment.id).at(-1);
    if (!last) return false;
    return Array.isArray(last.tasks) ? last.tasks.includes(taskId) : true;
  }
  if (awaitingJudgement(session, segment)) {
    const live = session.reviews.filter((one) => one.voidedAt === null && one.scope === "segment" && one.segment === segment.id);
    const last = live.at(-1);
    if (!last) return false;
    return Array.isArray(last.results) ? last.results.some((one) => one.id === taskId) : true;
  }
  return false;
};

// 下一个段：队列里最后一个还没关闭的段（清单排好的就是它）。


