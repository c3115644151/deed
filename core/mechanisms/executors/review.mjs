// mechanisms/executors/review: 「现在该谁审、清单在哪」。宿主插件拿这一句决定起不起一个审查者，
// 所以它只读、不记账，也不回答"人该按哪一下"——判决与签收是人的手，这里永远不提。
import { settledSheets } from "../../facts/review.mjs";
import { currentSession } from "./session.mjs";
import { dueSegment } from "../../policy/review/due-segment.mjs";


export function reviewDue(doc, config = null) {
  const one = dueOf(doc, config);
  // 同时把「哪些清单已经有结局」带出去：宿主插件不必再去读账本尾巴解这个。
  return one ? { ...one, settled: settledSheets(currentSession(doc)) } : null;
}

const dueOf = (doc, config) => {
  const session = currentSession(doc);
  if (!session || session.closeKind) return null;
  if (session.segments.length === 0) return null;
  return dueSegment(session, config);
};

// 卡上的执行器入口：deed mechanism run review
export function decide({ doc, input = {} }) {
  return reviewDue(doc, input.config ?? null);
}
