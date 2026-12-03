// policy/review/standing: 审查对这一段此刻的全部事实，一次算清。
//
// 三个读者各有各的表达：状态屏给一个词、闸给一句"能不能出清单"、显示面给一个阶段。
// 但它们问的是同一批事实——在案结论、结论还立不立、审查设置要不要求审、有没有可判
// 的东西、还有没交的条目、自上一份结论以来动过没有。从前这三处各算一遍，
// 于是改一条规矩要动三个文件，漏一处就出现"同一屏两个说法"（T173 就是这么来的）。
//
// 纯的：事实都从 session 上读；不读盘、不看时钟、不印话。
import { tasksIn } from "../task.mjs";
import { lastSegmentChange } from "../segment.mjs";
import { emptySegment, reviewable } from "./gate.mjs";
import { verdictStands } from "./stands.mjs";
import { reviewOf } from "./verdict.mjs";

export const standing = (config, session, segment) => {
  const review = segment ? reviewOf(session, segment) : null;
  const tasks = segment ? tasksIn(session, segment) : [];
  const todo = tasks.filter((one) => one.status === "todo").length;
  const last = review ? lastSegmentChange(session, segment) : null;
  return {
    review,
    verdict: review?.verdict ?? null,
    // 结论还回答的是现在这份内容吗（之后又交过活，它就旧了）。
    stands: Boolean(review) && verdictStands(session, segment),
    // 审查设置要不要求这一段有一份独立结论。没声明设置时按"要"算。
    // 「这一段要不要审」不再算：审查是可选工具，能判的东西在不在才是事实（§17.3）。
  needed: segment ? reviewable(session, segment) : false,
    // 有没有可判的东西：有交付，或者有结论在案要落回来。
    judgeable: Boolean(segment) && reviewable(session, segment),
    // 有活、可一条交付都没有：没有可判的东西，等的是封存。
    empty: Boolean(segment) && emptySegment(session, segment),
    todo,
    total: tasks.length,
    // 自上一份结论以来动过没有：没动过就不该另出一份（判的是同一批字节）。
    moved: last !== null && review !== null && last > review.at,
  };
};
