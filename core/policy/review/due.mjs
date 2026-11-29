// policy/review/due: 「现在该谁审、清单在哪」。宿主插件拿这一句决定起不起一个审查者，
// 所以它只读、不记账，也不回答"人该按哪一下"——判决与签收是人的手，这里永远不提。
import { settledSheets } from "../../facts/review.mjs";
import { currentSession } from "../session.mjs";
import { needsPeriodReview } from "../period.mjs";
import { duePeriod } from "./due-period.mjs";
import { dueSegment } from "./due-segment.mjs";


export function reviewDue(doc, config = null) {
  const one = dueOf(doc, config);
  // 顺手把「哪些清单已经有结局」带出去：宿主插件不必再去读账本尾巴解这个。
  return one ? { ...one, settled: settledSheets(currentSession(doc)) } : null;
}

const dueOf = (doc, config) => {
  const session = currentSession(doc);
  if (!session || session.closeKind) return null;
  if (session.segments.length === 0) return null;
  // 各段都关了才谈期审：那之前插队等于用一份期审清单答一个还没成形的问题。
  if (needsPeriodReview(session)) return duePeriod(session);
  return dueSegment(session, config);
};
