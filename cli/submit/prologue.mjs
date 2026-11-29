// cli/submit/prologue.mjs
// 一份清单的开头：这一批先落什么、一条都没有算什么。这份文件只回答这一个问题。
//
// 纯的：不读盘、不写盘、不印话。它写出事件表的第一格（目的），并把这一批共用的 ctx
// 交出去——段号、领到的号、已经提到的条目都在 ctx 上，只在这一批里活着。
import { takingSegment } from "../../core/policy/segment.mjs";
import { refuse } from "./refusal.mjs";

// 翻译的第一段。进：解析好的清单 + 那一刻的账本 + verb 量出来/跑出来的事实。
// 出：ctx；中途被拒时抛 PlanRefused（由 planEvents 收成返回值）。
export const openBatch = (input) => {
  const { plan, session: one, firstNumber, surface, undoOf, observed, earlierRun, changed, bytes, sha, expectsOf } = input;
  const by = "agent";
  const specs = [];
  const said = plan.goal.startsWith("（还没写") ? "" : plan.goal;
  if (said && said !== (one.goal?.text ?? "")) specs.push({ k: "goal.set", s: one.id, text: said, by });
  if (plan.items.length === 0 && one.tasks.length === 0) refuse("清单里一条都没有：先写一条再 submit");
  return {
    plan, one, firstNumber, surface, undoOf, observed, earlierRun, changed, bytes, sha, expectsOf,
    by, specs,
    known: new Map(one.tasks.map((t) => [t.id, t])),
    bySection: new Map(),
    mentioned: new Set(),
    // 收活只有一段：这一段之外的段只能记条目，交付要等它轮到。
    // 收活的那一段只有一个答案：takingSegment（它认得「预排的段排队、等判决的段照收」）。
    // 这里原来自己找了「未关闭且未预排」的段，与它分叉过一次：预排的空段落不进活，
    // 新活被开进新的一段，那段空的就永远开着。
    take: takingSegment(one),
    // 同一批里新开的段也要占号：doc0 还没被这一批改过，只看它会开出两个同号的段。
    topNumber: one.segments.reduce((top, seg) => Math.max(top, Number(seg.id.split(".").pop()) || 0), 0),
    seq: firstNumber,
    // 这一批逐条判下来落不下去的那几条：收齐了一次报全，别一条一条试。
    problems: [],
    usedOrders: new Set(),
    planOf: new Map(),
  };
};
