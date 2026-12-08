// policy/review/unjudged: 这一段有哪几条交付还没被任何一份记录在账本上结论判过。
//
// 它是「要不要另出一份清单」的一问：结论通过之后这一段照收新活（谁也不冻了），
// 那些活没有判定，下一份清单只判它们。它不回答谁该按哪一下——判决那一层退场了（§17.3）。
import { tasksIn } from "../task.mjs";
import { settledSince } from "./settled-result.mjs";
import { reviewOf } from "./verdict.mjs";

export const unjudgedIn = (session, segment) => {
  const review = reviewOf(session, segment);
  if (!review) return [];
  // 跳过是「看过了，这次不判」：它不留下需要补判的条目，也不再催一份新清单。
  if (review.verdict === "skip") return [];
  return tasksIn(session, segment)
    .filter((one) => one.status === "done" || one.status === "accepted")
    .filter((one) => !(review.results ?? []).some((each) => each.id === one.id) && !settledSince(session, one))
    .map((one) => one.id);
};
