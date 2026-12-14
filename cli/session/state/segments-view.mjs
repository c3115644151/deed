// cli/session/state/segments-view.mjs：段的那一屏——先概述别的开着的段，再把接收交付的那一段细印。
import fs from "node:fs";

import { countIn } from "../../../core/policy/task.mjs";
import { phaseOf } from "../../../core/mechanisms/executors/session.mjs";
import { openSegment, takingSegment } from "../../../core/policy/segment.mjs";
import { stageOf } from "../../../core/policy/stage.mjs";
import { planOf } from "../../../lib/session-dir.mjs";
import { ROOT } from "../base.mjs";
import { showSegments } from "../segments.mjs";

export function segmentsView(config, open, full) {
  // 手上有两段时（一段在审、一段在接收交付）两段都要露脸：只印"当前那一段"，
  // 读者会以为后来的活没地方去。在审的那一段排在前面说一句，接收交付的那一段照旧细印。
  const seg = openSegment(open);
  const unclosed = open.segments.filter((one) => one.closedAt === null);
  // 接收交付的是哪一段只问 policy：这一屏从前自己按 verdict 与位置猜了一遍（还取最后一个），
  // 与交付真正落点不是同一段时，屏上说"正在接收交付"的地方与活实际去的地方对不上。
  const taking = takingSegment(open);
  const shown = taking ?? seg ?? open.segments[open.segments.length - 1];
  // 一段只印一遍：shown 之外的段才走这一句概述（从前每段按 verdict 猜标签，
  // 同一个在审的段会既当概述又当正文，印两遍）。
  for (const other of unclosed.filter((one) => one !== shown)) {
    const c = countIn(open, other);
    // 这一段此刻是什么样只问 policy 的 stageOf：卡片上叫"在判"，这里叫"清单发出去、等结论"，
    // 读的人会以为说的是两件事。
    const stage = stageOf(open, other, config);
    const label =
      stage === "queued"
        ? "排队中，只记条目"
        : stage === "judging"
          ? "清单已发出，等待结论"
          : stage === "judgeable"
            ? "可以审查（可选）"
            : other.verdict === "exempt"
              ? "免审（旧账本的封存）"
              : "接收交付";
    console.log(
      "  段 " + other.id + " · " + label + " · " + c.total + " 条（未做 " + c.todo + " · 已交付 " + (c.done + c.accepted) + "）",
    );
  }
  showSegments(config, open, shown);
  if (full && !open.closeKind && phaseOf(open) !== "discuss" && !fs.existsSync(planOf(ROOT, open)))
    console.log("  计划 · 未写（可选）");
}