// review/wanted: 这一段按审查设置该等什么——免审等封存、要审等清单、有活却一条没交等封存。
//
// 这三句原来住在 stage.mjs 的 afterReview 里，把它顶到 9 个分支。它不是「此刻是什么样」的一部分：
// 它回答的是「审查这一侧要它交什么」，与 reviewState 的 empty 是同一个判断。
import { emptySegment, needsReview, reviewable } from "./gate.mjs";

export const wanted = (session, segment, config) => {
  if (!needsReview(config, session, segment)) return "exempt";
  if (reviewable(session, segment)) return "review";
  return emptySegment(session, segment) ? "empty" : null;
};
