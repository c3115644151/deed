// cli/session/segments.mjs：状态里「这一段现在是什么样」那一屏——条目的记号、标准过期的提示、结论。
// 它只印；一段收了多少、谁没做，都从 core 的问句里取。
import { countIn, tasksIn } from "../../core/policy/task.mjs";
import { reviewOf } from "../../core/policy/review/verdict.mjs";
import { reviewState } from "../../core/policy/review/state.mjs";
import { findStaleTasks } from "../../core/stale.mjs";
import { stamp0 } from "../../lib/format.mjs";
import { commandSurface } from "../session.mjs";

export const REVIEW_LABEL = {
  exempt: "免审（全部落在 exempt）",
  missing: "要审 · 结论还没记下来",
  pass: "审查通过",
  fail: "不合格 · 退回",
  rework: "退回重做",
  stale: "结论旧了（之后又交过活）",
};

export function showSegments(config, open, shown) {
  if (!shown) {
    console.log("  还没有段：范围说完就写第一条任务");
  } else {
    const count = countIn(open, shown);
    console.log(
      "  段 " + shown.id + " · 开于 " + stamp0(shown.openedAt) + " · " + count.total + " 条（未做 " + count.todo + " · 已交付 " + (count.done + count.accepted) + "）· " + (shown.closedAt
        ? (shown.verdict === "exempt" ? "免审 · " : "判过 · ") + stamp0(shown.closedAt)
        : REVIEW_LABEL[reviewState(config, open, shown)]),
    );
    for (const task of tasksIn(open, shown)) {
      const mark = { todo: "○", done: "●", accepted: "✓", deferred: "…", dropped: "×" }[task.status];
      console.log(
        "    " + mark + " " + task.id + " " + task.title +
          ((task.revived ?? []).length > 0 ? "（撤回过放弃）" : "") +
          "  ·  " + task.criteria,
      );
    }
    // 标准过期：只比对命令面（SPEC 的动词与开关），不猜、不挡动作。
    // 陌生 agent 看到这一行就知道"这条要先重新理解，别照着旧做法敲"。
    const surface = commandSurface();
    const stale = surface ? findStaleTasks(open.tasks, open.segments, surface) : [];
    for (const one of stale)
      console.log("    " + one.id + " 的标准提到已经没有的写法：" + one.ref + "（" + one.why + "）——先重新理解这条，别照旧做法敲");

    const review = reviewOf(open, shown);
    if (review) {
      console.log("    审查 " + review.id + " · " + review.by + " · " + review.verdict + " · " + stamp0(review.at));
      for (const one of review.findings) console.log("      发现 · " + one);
    }
  }
}
