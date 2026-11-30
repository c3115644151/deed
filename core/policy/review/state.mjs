// policy/review/state: 这一段现在处于哪种审查状态——结论在案且立得住，还是旧了、缺了、免审、没有可判的。
// 结论在案优先于"要不要审"：审查者发现了问题，不因为一条 glob 就被忽略。
//
// 事实由 standing 一次算清，这里只决定"显示成哪个词"。从前它自己把 needsReview、
// reviewable、emptySegment 各调一遍，与闸和显示面各有一份顺序。
import { standing } from "./standing.mjs";

export function reviewState(config, session, segment) {
  const one = standing(config, session, segment);
  if (one.verdict === "fail") return "fail";
  if (one.verdict === "pass" && !one.stands) return "stale";
  if (!one.needed) return one.verdict === "pass" ? "pass" : "exempt";
  if (one.empty) return "empty";
  return one.verdict === "pass" ? "pass" : "missing";
}
