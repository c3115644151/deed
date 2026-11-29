// cli/session/segments.mjs：状态里「这一段现在是什么样」那一屏——要动的活、判没过的原话、结论。
// 它只印；一段收了多少、哪几条要动、「上次判没过」是审查者哪句话，都从 core 的问句里取。
import { countIn } from "../../core/policy/task.mjs";
import { frontOf } from "../../core/policy/session.mjs";
import { reviewOf } from "../../core/policy/review/verdict.mjs";
import { reviewState } from "../../core/policy/review/state.mjs";
import { findStaleTasks } from "../../core/stale.mjs";
import { stamp0 } from "../../lib/format.mjs";
import { commandSurface } from "./look.mjs";

export const REVIEW_LABEL = {
  exempt: "免审（全部落在 exempt）",
  missing: "要审 · 结论还没记下来",
  pass: "审查通过",
  fail: "不合格 · 退回",
  rework: "退回重做",
  stale: "结论旧了（之后又交过活）",
};

const MARK = { todo: "○", done: "●", accepted: "✓", deferred: "…", dropped: "×" };

// 一条还没动手的条目：做的那一条带标准（要照着动手），等着的那几条只留标题。
// 一次只做一件事，这一屏也只放要动的活——已交付、撤回、放弃的只报数，
// 完整的那份在清单（.deed/plan.md）里，这里再列一遍只会把它推远。
const lineOf = (task, criteria) =>
  "    " + MARK[task.status] + " " + task.id + " " + task.title +
  ((task.revived ?? []).length > 0 ? "（撤回过放弃）" : "") +
  (criteria ? "  ·  " + task.criteria : "");

const unmetLine = (one) =>
  "      上次判没过 · " + (one.last.note ?? "那张清单里没留原话（" + stamp0(one.last.at) + " 的结论）");

// 「已完成 53 条」不列号：一屏里五十三条号换不来一个动作；八条以内就顺手列出来。
const tally = (label, tasks) =>
  tasks.length === 0
    ? null
    : "    " + label + " " + tasks.length + " 条" + (tasks.length <= 8 ? " · " + tasks.map((one) => one.id).join(" ") : "");

export function showSegments(config, open, shown) {
  if (!shown) {
    console.log("  还没有段：范围说完就写第一条任务");
    return;
  }
  const count = countIn(open, shown);
  console.log(
    "  段 " + shown.id + " · 开于 " + stamp0(shown.openedAt) + " · " + count.total + " 条（未做 " + count.todo + " · 已交付 " + (count.done + count.accepted) + "）· " + (shown.closedAt
      ? (shown.verdict === "exempt" ? "免审 · " : "判过 · ") + stamp0(shown.closedAt)
      : REVIEW_LABEL[reviewState(config, open, shown)]),
  );
  const front = frontOf(open, shown);
  const unmetOf = (task) => front.unmet.find((one) => one.task.id === task.id) ?? null;
  if (front.doing) {
    console.log(lineOf(front.doing, true));
    const bad = unmetOf(front.doing);
    if (bad) console.log(unmetLine(bad));
  }
  for (const task of front.waiting) {
    console.log(lineOf(task, false));
    const bad = unmetOf(task);
    if (bad) console.log(unmetLine(bad));
  }
  // 标准过期：只比对命令面（SPEC 的动词与开关），只对还没动手的条目说，不猜、不挡动作。
  // 陌生 agent 看到这一行就知道"这条要先重新理解，别照着旧做法敲"。
  const surface = commandSurface();
  if (surface && front.doing) {
    const stale = new Map(findStaleTasks(open.tasks, open.segments, surface).map((one) => [one.id, one]));
    for (const task of [front.doing, ...front.waiting]) {
      const one = stale.get(task.id);
      if (one)
        console.log("      " + one.id + " 的标准提到已经没有的写法：" + one.ref + "（" + one.why + "）——先重新理解这条，别照旧做法敲");
    }
  }
  for (const line of [tally("已完成", front.done), tally("撤回或放弃", front.closed)]) if (line) console.log(line);
  const review = reviewOf(open, shown);
  if (review) {
    console.log("    审查 " + review.id + " · " + review.by + " · " + review.verdict + " · " + stamp0(review.at));
    for (const one of review.findings) console.log("      发现 · " + one);
  }
}
