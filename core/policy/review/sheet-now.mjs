// policy/review/sheet-now: 这一段此刻能不能出一份新清单。
//
// 两处一直各写一遍：面板上「开始审查」那一格（gates/review.mjs），和"谁该起审查者"
// （review/due-segment.mjs）。闸不问"结论还立不立得住"、不问"还有没有没交的条目"、
// 也不问"自上一份结论以来动过没有"，于是人按得下一份没人该答的卷子——审的是没成形的条目、
// 或者判的是同一批字节。
import { tasksIn } from "../task.mjs";
import { needsReview, reviewable } from "./gate.mjs";
import { verdictStands } from "./stands.mjs";
import { reviewOf } from "./verdict.mjs";
import { lastSegmentChange } from "../segment.mjs";

export const sheetNow = (config, session, segment) => {
  if (!reviewable(session, segment))
    return { ok: false, why: segment.id + " 没有交付，也没有在案结论：这一段不用审，直接封" };
  // 结论在案、判的还是现在这份内容：此刻轮到人判，不再出清单。结论过期（之后又交了活）
  // 才重新出——否则这一段永远停在"等判决"，该审的那一步谁都不动。
  if (verdictStands(session, segment))
    return { ok: false, why: segment.id + " 审查通过了、结论还立着：等你判决，不再出清单" };
  if (config && !needsReview(config, session, segment))
    return { ok: false, why: segment.id + " 没有新改动要审（改动全落在免审路径）：它的结局是封存，不是一份没人答的卷子" };
  // 还有没交的条目：清单上写的东西还没成形，出了也是旧的。
  if (tasksIn(session, segment).some((one) => one.status === "todo"))
    return { ok: false, why: segment.id + " 还有没交付的条目：清单等交付完再出" };
  // 出清单要有理由：自上一份结论以来，这一段真的变过。少了这一条，一次不合格之后
  // 会立刻再出一份清单——判的是同一批字节、同一个问题，作者被一次次叫醒而没人改过东西。
  const judged = reviewOf(session, segment);
  if (judged) {
    const moved = lastSegmentChange(session, segment);
    if (moved === null || moved <= judged.at)
      return { ok: false, why: segment.id + " 自上一份结论以来没动过：先动手改，再出清单" };
  }
  return { ok: true, why: "" };
};
