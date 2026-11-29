// policy/review/state: 这一段现在处于哪种审查状态——结论在案且立得住，还是旧了、缺了、免审、不合格。
// A conclusion already on disk outranks the question of whether one was needed:
// a reviewer who found something is never ignored because of a glob.
import { reviewOf } from "./verdict.mjs";
import { verdictStands } from "./stands.mjs";
import { emptySegment, needsReview } from "./gate.mjs";


export function reviewState(config, session, segment) {
  const review = reviewOf(session, segment);
  if (review?.verdict === "fail") return "fail";
  if (review?.verdict === "pass" && !verdictStands(session, segment)) return "stale";
  if (!needsReview(config, session, segment)) return review?.verdict === "pass" ? "pass" : "exempt";
  // 一条交付都没有（条目全放弃了）：出清单只是让审查者读「这一段什么也没做」。
  // 这不是「缺一份清单」，是「没有可判的东西」——它的结局是封存。
  if (emptySegment(session, segment)) return "empty";
  return review?.verdict === "pass" ? "pass" : "missing";
}
