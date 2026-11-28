// policy/step/missing: 这一段还没有结论。清单在身上就落它，不在就等人按「开始审查」。
import { freshBrief } from "../review/brief.mjs";
import { voidedReview } from "../review/verdict.mjs";


export const missingSeat = (session, segment, state, total) => {
  if (state !== "missing") return null;
  const handed = freshBrief(session, segment);
  if (handed) return { kind: "verdict-missing-fresh", segment, brief: handed.brief, total };
  // 放弃过的段再有活时，那份结论是"重新开始"，不是"第一次开始"。
  return { kind: voidedReview(session, segment) ? "verdict-missing-retry" : "verdict-missing-start", segment, total };
};
