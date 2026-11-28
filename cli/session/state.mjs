// cli/session/state.mjs：deed state 印出来的那几屏字——这一期、下一步、段与条目、欠着什么。
// 它只印，不算：该谁动由 core/policy/step.mjs 说，这里照抄。
import fs from "node:fs";
import path from "node:path";
import { projectState } from "../../core/checks.mjs";
import { currentSession, goalOf, reading, pressure } from "../../core/policy/session.mjs";
import { nextAction } from "../../core/policy/step.mjs";
import { byOrder, countIn, tasksIn } from "../../core/policy/task.mjs";
import { openSegment, takingSegment } from "../../core/policy/segment.mjs";
import { configDrift, needsReview, reviewOf, reviewState, verdictStands } from "../../core/policy/review.mjs";
import { debt, signBlockers } from "../../core/policy/sign.mjs";
import { userTurns } from "../../core/facts/turns.mjs";
import { treeOf } from "../../lib/tree.mjs";
import { paths } from "../../lib/store.mjs";
import { readConfigFile } from "../../lib/store.mjs";
import { findStaleTasks } from "../../core/stale.mjs";
import { stamp0 } from "../../lib/format.mjs";
import { ROOT, commandSurface, load, show, split } from "../session.mjs";

const REVIEW_LABEL = {
  exempt: "免审（全部落在 exempt）",
  missing: "要审 · 结论还没落盘",
  pass: "审查通过",
  fail: "审查不合格",
  stale: "结论过期 · 审的是旧内容，要重审",
};

export function printState() {
  const { doc, events } = load();
  const config = doc.config;
  const open = currentSession(doc);
  // 没接过 deed 的目录不能看起来"一切正常"：状态里每个字都得有账本撑着。
  if (!config) {
    console.log("");
    console.log("这个目录还没接 deed · 先 deed init（把审查设置基线记进账本）");
    console.log("  账本 " + (events.length ? events.length + " 条，但没有审查设置：不知道哪些改动要审" : "还没有"));
    console.log("");
    return;
  }
  console.log("");
  // 体检层的一行：这个工作区是不是项目、通过了几条。状态是算出来的，所以每看一次算一次；
  // 目录快照只在这一条里用得上，算不出来也不影响下面的输出。
  const standing = projectState(doc, treeOf(ROOT));
  console.log(
    standing.declared
      ? "项目 · " + standing.shape + " · " + standing.passed + "/" + standing.total +
          (standing.missing.length ? "（未通过：" + standing.missing.join("、") + "）" : "（已认可）")
      : "项目 · 没有声明（工作区模式：三种状态照常）",
  );
  console.log("状态 · " + ({ idle: "没有在推进的会话", discuss: "讨论", execute: "执行", accept: "验收" }[reading(doc)]));
  if (!open) {
    console.log(
      doc.sessions.length === 0
        ? "（还没有会话；下一轮对话会开第一期）"
        : "（上一期已结束；下一轮对话会自己开新期）",
    );
  } else {
    const seg = openSegment(open);
    console.log(
      "会话 " + open.id + " · 开于 " + stamp0(open.openedAt) + " · " + userTurns(open).length + " 轮 · " + open.segments.length + " 段",
    );
    // 一期要做成什么，是期审与签收的尺子。单段的期只有一次审，那时它只是背景，
    // 不必天天在状态里催一句「还没有」；多段的期每段之后还要对着它说通不通，
    // 才把它按尺子的名字印出来。缺席只在它真的要用的地方说，其余时候不吭声。
    const aim = goalOf(open);
    const multi = open.segments.length > 1;
    if (aim) console.log("  " + (multi ? "整期审的尺子 · " : "目的 · ") + aim);
    else if (multi)
      console.log('  整期审的尺子 · 还没有（写在清单第一行「# 这一期要做成什么」下面，deed submit 记账）：多段的期审与签收拿它当尺子');
    // 手上有两段时（一段等判决、一段在收活）两段都要露脸：只印"当前那一段"，
    // 读者会以为后来的活没地方去。等判决的那一段排在前面说一句，收活的那一段照旧细印。
    const unclosed = open.segments.filter((one) => one.closedAt === null);
    // 收活的是「排进来、没计划在后面」的那一段（core/rules.mjs 的 takingSegment）：
    // 按 verdict 猜会把排好的下一段当成正在收活的那一段，读的人以为活该落在还没轮到的地方。
    const taking = unclosed.filter((one) => one.plannedAt === null && one.verdict !== "pass").at(-1) ?? null;
    const shown = taking ?? seg ?? open.segments[open.segments.length - 1];
    // 一段只印一遍：shown 之外的段才走这一句概述（从前每段按 verdict 猜标签，
    // 同一个等判决的段会既当概述又当正文，印两遍）。
    for (const other of unclosed.filter((one) => one !== shown)) {
      const c = countIn(open, other);
      const label =
        other.plannedAt !== null
          ? "还没轮到、只记条目"
          : other.verdict === "pass"
            ? "审查通过、等你判决"
            : "清单发出去、等结论";
      console.log(
        "  段 " + other.id + " · " + label + " · " + c.total + " 条（未做 " + c.todo + " · 已交付 " + (c.done + c.accepted) + "）",
      );
    }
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
    const owed = debt(open);
    if (owed.deferred.length + owed.dropped.length > 0)
      console.log("  还没结 · 延后 " + show(owed.deferred) + " · 放弃 " + show(owed.dropped));
    const blockers = signBlockers(doc, open, config);
    console.log("  签收 " + (blockers.length === 0 ? "可行" : "差：" + blockers.join("；")));
    const watch = pressure(open);
    if (watch && watch.tasks > 3) console.log("  提示 · 这一段已经 " + watch.tasks + " 条，还压着 " + watch.undecided + " 条待判");
  }
  for (const one of doc.sessions)
    if (one.closedAt)
      console.log(
        "  已结束 · " + one.id + " · " + (one.title ?? "未命名") + " · " + (one.closeKind === "signed" ? "签收" : "强制归档") + " · " + stamp0(one.closedAt),
      );
  for (const change of doc.changes)
    console.log("  审查设置改过 · " + change.key + " · " + stamp0(change.at) + " · " + change.by + " · " + change.why);
  const drift = configDrift(doc.config, readConfigFile(ROOT));
  if (drift.length > 0)
    console.log(
      "  审查设置 文件与账本不一致 · " + drift.map((one) => one.key).join("、") + "（规则只认账本；改审查设置用 deed init --force … --why）",
    );
  const step = nextAction(doc, config);
  console.log("");
  console.log("下一步 · " + step.who + " · " + step.what + "：" + step.text);
  console.log("  " + step.command);
  console.log("");
  if (!fs.existsSync(paths(ROOT).log)) console.log("还没有账本 · deed init 之后才有");
  else console.log("账本 " + events.length + " 条 · " + (path.relative(ROOT, paths(ROOT).log) || ".deed/log"));
  console.log("");
}

// The brief is the reviewer input: one file per verdict, never overwritten.
// The bytes are decided here, written only once the event is on disk -- a
// verdict that fold refuses must not leave a brief nobody will ever read.
// 接过之后能立刻做完的几件事。一次说全，省得 agent 再翻文档去猜；
// 每一件都是可选的：没人做，账本照样能往下走。
export function optionalBlock(config) {
  const port = config.board.port;
  return [
    " 接下来这几件都能现在做完（都可选，不做也不会坏）：",
    "   规则     deed init --print-agents  → 原样粘进 AGENTS.md 或 CLAUDE.md（deed 不写那个文件）",
    "   面板     deed serve                → 本机 http://127.0.0.1:" + port + "（只读 + 签收与推翻两个闸）",
    "   体检     deed check --ledger       → 账本坏在哪、接入还缺什么",
    "   审查设置     deed check --gates        → 跑这个工作区的门（没有门时它会说没有，并给一行写法）",
    "   改审查设置   deed init --force --review \"…\" --exempt \"…\" --port " + port + " --why \"为什么改\"",
  ];
}
