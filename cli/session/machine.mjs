// machine: `deed state --json` 的那一面——同一份判断的机器可读格式。
// 宿主钩子按它决定要不要提醒、提醒哪一组；它只说算出来的东西（状态、阶段、下一步），
// 不另算一套：印字那一面（state.mjs）读的也是同一批判断。
import fs from "node:fs";
import path from "node:path";
import { currentSession, sessionById, goalOf, phaseOf, statusOf } from "../../core/mechanisms/executors/session.mjs";
import { nextAction } from "../../core/policy/step.mjs";
import { verbsFor } from "../../core/policy/verbs.mjs";
import { userTurns } from "../../core/facts/turns.mjs";
import { dirOf, notesHasContent, planOf } from "../../lib/session-dir.mjs";
import { hookConnected, hookNotice } from "../../lib/heartbeat.mjs";
import { reviewDue } from "../../core/mechanisms/executors/review.mjs";
import { activePhase, phasesOf } from "../../core/facts/roadmap.mjs";
import { ROOT } from "./base.mjs";

// 同一份判断的机器可读格式：宿主钩子按它决定要不要提醒、提醒哪一组。
// 它只说算出来的东西（状态、阶段、下一步），不另算一套——印字那一面读的也是这里。
export function showState(doc, sessionId = null) {
  const home = sessionId ? sessionById(doc, sessionId) : currentSession(doc);
  const step = nextAction(doc, doc.config, home);
  const due = home ? reviewDue(doc, doc.config) : null;
  const count = (one) => {
    const total = one.tasks.length;
    const todo = one.tasks.filter((task) => task.status === "todo").length;
    return { total, todo, done: total - todo };
  };
  const phase = home ? activePhase(doc.roadmap) : null;
  return {
    phase: home ? phaseOf(home) : "idle",
    status: home ? statusOf(home) : "idle",
    session: home
      ? {
          id: home.id,
          name: home.name?.text ?? null,
          goal: goalOf(home),
          dir: path.relative(ROOT, dirOf(ROOT, home)).split(path.sep).join("/"),
          turns: userTurns(home).length,
          segments: home.segments.length,
          tasks: count(home),
          notes: { hasContent: notesHasContent(ROOT, home) },
          plan: { written: fs.existsSync(planOf(ROOT, home)) },
          // needs 是机器分派键：brief = 该出清单（deed review --segment）；write = 该写结论并记账
          // （deed review --segment S01.1 --submit）。两条命令别混成一句——它们是这一步的前后两半。
          review: due
            ? {
                segment: due.segment,
                needs: due.needs,
                command: due.needs === "write" ? "deed review --segment " + due.segment + " --submit" : "deed review --segment " + due.segment,
              }
            : null,
          roadmapPhase: home.phase ?? null,
        }
      : null,
    // 原文进不进账本，是这一屏该说的硬事实：没接钩子时对话一个字都不会留下。
    hook: { connected: hookConnected(ROOT), notice: hookNotice(ROOT) },
    // kind 是这一步的分派键（discuss / open-segment / deliver / sign …）：agent 按它决定走哪条支路，
    // 不必去解析那一句中文——「读回执」这件事要有一个不靠语言猜的入口。
    next: {
      who: step.who,
      what: step.what,
      text: step.text,
      command: step.command,
      kind: step.kind ?? null,
      segment: step.segment ?? null,
      // 这一步能敲哪些动词：机读的分派表（core/policy/verbs）。agent 不必去翻帮助才知道有什么可用。
      allowed: verbsFor(step.kind),
    },
    roadmap: doc.roadmap
      ? {
          goal: doc.roadmap.goal?.text ?? null,
          active: doc.roadmap.active,
          activePhase: phase ? { id: phase.id, title: phase.title, status: phase.status } : null,
          phases: phasesOf(doc.roadmap).map((one) => ({ id: one.id, title: one.title, status: one.status })),
        }
      : null,
    archives: doc.sessions.map((one) => ({
      id: one.id,
      name: one.name?.text ?? null,
      goal: goalOf(one),
      status: statusOf(one),
      phase: phaseOf(one),
      closedAt: one.closedAt,
    })),
  };
}
