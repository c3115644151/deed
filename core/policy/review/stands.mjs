// policy/review/stands: 一句结论算不算数，看它判的那份内容还是不是现在这份。
// 三处（下一步、该谁审、签收）各自判一遍"pass 还成不成立"，就会各说各话：
// 本该重审的段，一处说等判决、一处说没 due。所以只在这里判一次。
import { tasksIn } from "../task.mjs";
import { settledSince } from "./settled-result.mjs";
import { lastSegmentChange } from "../segment.mjs";
import { reviewOf } from "./verdict.mjs";


export const verdictStands = (session, segment) => {
  if (!segment || segment.verdict !== "pass") return false;
  const review = reviewOf(session, segment);
  if (!review) return false;
  // 还有没交付的条目：这一段还没做完，判决不该落（pass 说的是"这一段做成这样就够了"）。
  if (tasksIn(session, segment).some((one) => one.status === "todo")) return false;
  const delivered = tasksIn(session, segment).filter((one) => one.status === "done" || one.status === "accepted");
  // 老账本里的结论没有逐条判定：那时"判过"就是整段，只能按时间算。
  if (!Array.isArray(review.results) || review.results.length === 0) {
    const moved = lastSegmentChange(session, segment);
    return !(moved !== null && moved > review.at);
  }
  return delivered.every((one) => {
    // 沿用的判定也算：清单只展开要重判的那几条，判过又没动过的不在 results 里。
    const verdict = review.results.find((r) => r.id === one.id) ?? settledSince(session, one);
    if (!verdict) return false;
    // 判过之后这一条又动过：那句判定说的是旧内容。
    const moved = [one.touchedAt, ...one.evidence.map((proof) => proof.at), ...(one.undone ?? []).map((gone) => gone.at)]
      .filter(Boolean)
      .some((at) => at > review.at);
    return !moved;
  });
};
