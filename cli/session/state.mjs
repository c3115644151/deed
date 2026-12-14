// cli/session/state.mjs：deed state 印出来的那几屏字——这一期、下一步、段与条目、欠着什么。
// 它只印，不算：该谁动由 core/policy/step.mjs 说，这里照抄。
//
// 下一步要动清单的那几步（交付、重新交付）：句子只说「在清单里勾上这一条」，
// 所以这里补一行路径——文件在哪，只有这一层知道（core 不读盘）。
//
// 一屏按「一处印一件事」拆开（cli/session/state/*.mjs）：这个文件只排顺序。
// 从前 45 个分支挤在一处，读的人要在一屏里跨十几件事找自己那一行。
import { currentSession, sessionById } from "../../core/mechanisms/executors/session.mjs";

import { heading } from "./state/heading.mjs";
import { roadmap } from "./state/roadmap.mjs";
import { dossier } from "./state/dossier.mjs";
import { none } from "./state/none.mjs";
import { archived, gate } from "./state/archive.mjs";
import { settings } from "./state/settings.mjs";
import { next } from "./state/next.mjs";

// 一屏只放「此刻要动的那一步」与它身边的实体。可空着的几项（名字、速记、计划文档）、
// 维护面的事实（是不是项目、宿主钩子接没接）不在这里催——它们在 deed check 与 --full 里。
export function printState(doc, events, sessionId = null, { full = false } = {}) {
  const config = doc.config;
  const open = sessionId ? sessionById(doc, sessionId) : currentSession(doc);
  if (!heading(doc, events, open, { full })) return;
  roadmap(doc);
  if (open) dossier(doc, open, config, { full });
  else none(doc);
  archived(doc);
  gate(doc);
  settings(doc, { full });
  next(doc, config, open, events);
}

export { showState } from "./machine.mjs";

// 接过之后能立刻做完的几件事。一次说全，省得 agent 再翻文档去猜；
// 每一件都是可选的：没人做，账本照样能往下走。
export function optionalBlock(config) {
  const port = config.board.port;
  return [
    "以下各项可以现在完成（均为可选）：",
    "   规则     deed init --print-agents  → 粘贴到 AGENTS.md 或 CLAUDE.md（deed 不写该文件）",
    "   技能     skills/deed/             → 放进宿主的技能目录（例如 ~/.dsh/skills/deed/）：那段规则靠它的名字按需加载",
    "   面板     deed panel                → 本机 http://127.0.0.1:" + port + "/pulse/（只读；一个写入口：签收）",
    "   入口     deed hub                  → 一个端口列出所有登记过的项目；在这个工作区跑一次，它就被登记",
    "   体检     deed check --all          → 项目体检 13 条明细与修法；未通过项各带一条出口",
    "   提交门   deed hook install         → 提交前跑一次 deed check --gate，红项不许进版本库（只放过这一次：git commit --no-verify）",
    "   维护     deed check --ledger · deed check --gates · deed init --force --port " + port + " --why \"改动原因\"" +
      "  → 账本逐行重放、按设置顺序跑门、把改过的设置收进账本",
  ];
}