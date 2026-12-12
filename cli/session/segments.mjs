// cli/session/segments.mjs：状态里「这一段现在是什么样」那一屏——要动的活、判定未通过的原话、结论。
// 它只印；一段收了多少、哪几条要动、「上次判定未通过」是审查者哪句话，都从 core 的问句里取。
import { countIn } from "../../core/policy/task.mjs";
import { frontOf } from "../../core/mechanisms/executors/session.mjs";
import { reviewOf } from "../../core/policy/review/verdict.mjs";
import { awaitingVerdict } from "../../core/facts/review.mjs";
import { stageOf, STAGE } from "../../core/policy/stage.mjs";
import { findStaleTasks } from "../../core/stale.mjs";
import { stamp0 } from "../../lib/format.mjs";
import { commandSurface } from "./look.mjs";

// 「这一段此刻是什么样」只问 stageOf：面板卡片与这一屏说的是同一个词。
// 从前这一屏走 reviewState（"要审 · 结论还没记下来"），而卡片走 stageOf（"在判"），
// 同一段在两处说两句话。

const MARK = { todo: "○", done: "●", accepted: "✓", deferred: "…", dropped: "×" };

// 一条还没动手的条目：做的那一条带标准（要照着动手），等着的那几条只留标题。
// 一次只做一件事，这一屏也只放要动的活——已交付、撤回、放弃的只报数，
// 完整的那份在清单（.deed/plan.md）里，这里再列一遍只会把它推远。
const lineOf = (task, criteria) =>
  "    " + MARK[task.status] + " " + task.id + " " + task.title +
  ((task.revived ?? []).length > 0 ? "（撤回过放弃）" : "") +
  (task.claim ? "  ·  领 " + task.claim.worker : "") +
  (criteria ? "  ·  " + task.criteria : "");

const unmetLine = (one) =>
  "      上次判定未通过 · " + (one.last.note ?? "该清单未留下意见（结论时间 " + stamp0(one.last.at) + "）");

// 「已完成 53 条」不列号：一屏里五十三条号换不来一个动作；八条以内就同时列出来。
const tally = (label, tasks) =>
  tasks.length === 0
    ? null
    : "    " + label + " " + tasks.length + " 条" + (tasks.length <= 8 ? " · " + tasks.map((one) => one.id).join(" ") : "");

export function showSegments(config, open, shown) {
  if (!shown) {
    console.log("  还没有段：确定范围后在清单里写第一条");
    return;
  }
  const count = countIn(open, shown);
  console.log(
    "  段 " + shown.id + " · 开于 " + stamp0(shown.openedAt) + " · " + count.total + " 条（未做 " + count.todo + " · 已交付 " + (count.done + count.accepted) + "）· " + (shown.closedAt
      ? (shown.verdict === "exempt" ? "免审 · " : shown.verdict === "pass" ? "审查通过 · " : "已关闭 · ") + stamp0(shown.closedAt)
      : STAGE[stageOf(open, shown, config)]),
  );
  // 清单已发出只占一行提示：它不挡下一步，也不挡签收（§17.3）。
  if (awaitingVerdict(open, shown)) console.log("      清单已发出，等待结论（不阻塞任何动作；写结论用 deed review --submit）");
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
        console.log("      " + one.id + " 的标准引用已不存在的写法：" + one.ref + "（" + one.why + "）；需要重新理解这条标准，不能沿用旧写法");
    }
  }
  for (const line of [tally("已完成", front.done), tally("撤回或放弃", front.closed)]) if (line) console.log(line);
  const review = reviewOf(open, shown);
  if (review) {
    console.log("    审查 " + review.id + " · " + review.by + " · " + review.verdict + " · " + stamp0(review.at));
    for (const one of review.findings) console.log("      发现 · " + one);
  }
}
