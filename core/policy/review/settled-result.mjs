// policy/review/settled-result：这一条上一次的判定还算不算数。
//
// 它原来住在 facts/task.mjs：那里是「这条条目现在的状态」，而「还用不用上一次的判定」
// 是一个要不要重判的决定——属于判断层。事实层只回答 lastResultOf 给出的是哪一条。
// 规矩只有一句：那一条自己被动过（交付、撤回、放弃、改到下一段、改标题、改标准都会推 touchedAt），
// 动过就要重判；没动过的，判定照旧算数。
import { lastResultOf } from "../../facts/task.mjs";

// 这条自上次判定以来动过吗：交付、撤回、放弃、改到下一段、改标题、改标准
// 都会把 touchedAt 推到后面。动过就要重判；没动过的，判定照旧算数。

export const settledSince = (session, task) => {
  const last = lastResultOf(session, task.id);
  if (!last) return null;
  if (task.status !== "done" && task.status !== "accepted" && task.status !== "dropped") return null;
  if (task.touchedAt && task.touchedAt > last.at) return null;
  return last;
};

