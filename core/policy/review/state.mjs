// policy/review/state: 这一段现在处于哪种审查状态——结论在案且立得住，还是旧了、缺了、免审、不合格。
// A conclusion already on disk outranks the question of whether one was needed:
// a reviewer who found something is never ignored because of a glob.
import { reviewOf } from "./verdict.mjs";
import { verdictStands } from "./stands.mjs";
import { needsReview } from "./gate.mjs";


export function reviewState(config, session, segment) {
  const review = reviewOf(session, segment);
  if (review?.verdict === "fail") return "fail";
  if (review?.verdict === "pass" && !verdictStands(session, segment)) return "stale";
  if (!needsReview(config, session, segment)) return review?.verdict === "pass" ? "pass" : "exempt";
  return review?.verdict === "pass" ? "pass" : "missing";
}
