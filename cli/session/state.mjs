import fs from "node:fs";

import path from "node:path";



import { fold } from "../../core/fold.mjs";






import { projectState } from "../../core/mechanisms/executors/checks.mjs";

import { treeOf } from "../../lib/tree.mjs";
import { hubPort, projectId, readHub } from "../../lib/projects.mjs";

import { countIn } from "../../core/policy/task.mjs";

import { currentSession, sessionById, goalOf, nameOf, phaseOf, pressure, reading, statusOf } from "../../core/mechanisms/executors/session.mjs";

import { debt } from "../../core/policy/sign/debt.mjs";

import { signBlockers } from "../../core/policy/sign/blockers.mjs";

import { nextAction } from "../../core/policy/step.mjs";
import { verbsFor } from "../../core/policy/verbs.mjs";

import { openSegment, takingSegment } from "../../core/policy/segment.mjs";
import { stageOf } from "../../core/policy/stage.mjs";


import { configDrift } from "../../core/policy/review/drift.mjs";


import { userTurns } from "../../core/facts/turns.mjs";

import { paths, readConfigFile, rel } from "../../lib/store.mjs";
import { notesHasContent, planOf, tasksOf } from "../../lib/session-dir.mjs";
import { reviewDue } from "../../core/mechanisms/executors/review.mjs";
import { activePhase, nextPhase, phaseById, phaseLabel, phasesOf } from "../../core/facts/roadmap.mjs";


import { stamp0 } from "../../lib/format.mjs";
import { runLine } from "../../lib/version.mjs";

import { loose } from "./loose.mjs";
import { ROOT } from "./base.mjs";

import { showSegments } from "./segments.mjs";

// 不从门面（cli/session.mjs）反向引：门面 re-export 本文件，那样就成了一个环。
import { show } from "./look.mjs";
import { hookConnected } from "../../lib/heartbeat.mjs";

// cli/session/state.mjs：deed state 印出来的那几屏字——这一期、下一步、段与条目、欠着什么。
// 它只印，不算：该谁动由 core/policy/step.mjs 说，这里照抄。
//
// 下一步要动清单的那几步（交付、重新交付）：句子只说「在清单里勾上这一条」，
// 所以这里补一行路径——文件在哪，只有这一层知道（core 不读盘）。
const PLAN_EDITS = new Set(["deliver", "fail-stuck", "fail-stuck-deferred"]);


// 一屏只放「此刻要动的那一步」与它身边的实体。可空着的几项（名字、速记、计划文档）、
// 维护面的事实（是不是项目、宿主钩子接没接）不在这里催——它们在 deed check 与 --full 里。
export function printState(doc, events, sessionId = null, { full = false } = {}) {
  const config = doc.config;
  const open = sessionId ? sessionById(doc, sessionId) : currentSession(doc);
  // 没接过 deed 的目录不能看起来"一切正常"：状态里每个字都得有账本撑着。
  if (!config) {
    console.log("");
    console.log("这个目录还没有接入 deed。先运行 deed init：它会把设置基线记进账本");
    console.log("  账本 " + (events.length ? events.length + " 条，但没有设置基线，读不出状态" : "还没有"));
    console.log("");
    return;
  }
  console.log("");
  // 敲的是哪一份 deed：自跑时改完代码、敲的却还是 PATH 上装的那份复制件，是最容易白忙一场的一种——
  // 版本号一样，行为不一样。没有档案时也要说，所以放在第一行，不进「有档案」那个分支。
  console.log(runLine({ root: ROOT }));
  // 这一屏只放「此刻要动的那一步」与它旁边的实体。体检那一行属于维护面，声明成项目、
  // 或者有红项时才印：一个工作区模式的新目录，第一行不该是"你还没声明成项目"。
  const standing = projectState(doc, treeOf(ROOT), { ok: true }, { scope: "project" });
  if (standing.declared)
    console.log(
      "项目 · " + standing.shape + " · " +
        (standing.missing.length ? standing.missing.length + " 项待处置" : "健康") +
        (standing.missing.length ? "（" + standing.missing.join("、") + "）" : ""),
    );
  // 宿主钩子接没接是硬事实，但它不是 agent 的动作：留给 deed check 与 --full。
  if (full && !hookConnected(ROOT)) console.log("原文 · 不进账本（宿主钩子未接，对话不会被记录）");
  // 没有档案时这一行是唯一的「状态」；有档案时它由下面那一行说，不再重复。
  if (!open) console.log("状态 · " + ({ idle: "没有在推进的会话", discuss: "讨论", execute: "执行", accept: "验收", archived: "归档（仍聚焦；继续写入会回到活跃）" }[reading(doc, open)]));
  if (doc.roadmap) {
    const active = activePhase(doc.roadmap);
    const planned = phasesOf(doc.roadmap).filter((one) => one.status === "planned");
    const next = nextPhase(doc.roadmap);
    console.log("整体计划 · " + (doc.roadmap.goal?.text ?? "（目标未写）"));
    console.log(
      "  计划段 · " +
        (active
          ? phaseLabel(active) + " · 进行中"
          : next
            ? "没有进行中的；deed open --phase " + next.id
            : planned[0]
              ? "没有进行中的；" + planned[0].id + " 的依赖还没完成"
              : "没有进行中的；deed phase add P" + (phasesOf(doc.roadmap).length + 1) + ' --title "…"'),
    );
    if (planned.length > 0) console.log("  之后 · " + planned.map(phaseLabel).join("；"));
  }
  if (!open) {
    console.log(
      doc.sessions.length === 0
        ? "（还没有档案；deed open 开一份）"
        : "（没有聚焦的档案；deed session 列出已有档案，deed session S01 指定其中一份）",
    );
  } else {
    const seg = openSegment(open);
    console.log(
      "档案 " + open.id + (open.name?.text ? " · " + open.name.text : "") + " · 开于 " + stamp0(open.openedAt) + " · " + userTurns(open).length + " 轮 · " + open.segments.length + " 段",
    );
    if (full && !open.name?.text) console.log('  名字 · 未定（deed session --name "一句话的档案名"）');
    // 入口是机器上的进程，不是账本里的事：一格端口服务所有已登记项目，这一期只是其中一条 /p/<id>/。
    // 探活交给 deed panel；这里只读名单里记着的那一格与它最后一次运行的 pid。
    if (full) {
      const hub = readHub();
      const runtime = hub.runtime;
      console.log(
        "  入口 · " + (runtime ? "记着 " + hubPort() + " · pid " + runtime.pid : "没记过运行中的入口（deed panel 会起一格并登记）") +
          " · 这一期 · /p/" + projectId(ROOT) + "/" +
          // 两个号分开说：入口服务所有登记项目，这一个数只属于「这一份账本单独预览」。
          (config.board?.port ? " · 预览号 " + config.board.port + "（deed serve，只管这一份账本）" : ""),
      );
    }
    if (open.phase) {
      const phase = phaseById(doc.roadmap, open.phase);
      if (phase) console.log("  计划段 · " + phaseLabel(phase));
    }
    // 状态（生命周期）与环节（在干什么）分开说：目录只是文档的住处，这两样都是算出来的。
    console.log("  状态 · " + ({ active: "活跃", awaiting: "待签收", archived: "归档" }[statusOf(open)] ?? "—") + " · 阶段 · " + ({ discuss: "讨论", execute: "执行", accept: "验收", archived: "归档" }[phaseOf(open)] ?? "—"));
    // 这一期要做成什么，是签收的尺子，也是审查者回头看直接时的背景。
    // 单段的期里它只是背景，不必天天催一句「还没有」；多段的期每段之后还要对着它说通不通，
    // 才把它按尺子的名字印出来。缺席只在它真的要用的地方说，其余时候不吭声。
    const aim = goalOf(open);
    const multi = open.segments.length > 1;
    if (full && aim && !notesHasContent(ROOT, open)) console.log("  速记 · 空（没有讨论记录）");
    if (aim) console.log("  " + (multi ? "整期的目的 · " : "目的 · ") + aim);
    else if (multi)
      console.log('  整期的目的 · 未写（写在清单第一行「# 这一期要做成什么」之下，deed submit 记账）；签收以它为标准');
    // 手上有两段时（一段在审、一段在接收交付）两段都要露脸：只印"当前那一段"，
    // 读者会以为后来的活没地方去。在审的那一段排在前面说一句，接收交付的那一段照旧细印。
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
    // 审查是流程外的可选机制：出不出清单、有没有结论，都不挡签收。它自己占一行，
    // 不搭在「签收 可行」后面——搭上去读起来像条件，而它从来不是条件。
    const due = reviewDue(doc, config);
    if (due) {
      const judge = due.needs === "verdict";
      console.log(
        "  审查 · " + due.segment + " " + (judge ? "清单已发出，等待结论" : "可以出清单") +
          " · 不挡签收（deed review --segment " + due.segment + (judge ? " --submit" : "") + "）",
      );
      // 结论该写进哪一份只有账本知道：清单发出时记下了那份文件名，这里照抄。
      if (judge && due.answer) console.log("        结论写进 " + due.answer);
    }
    const owed = debt(open);
    if (owed.deferred.length + owed.dropped.length > 0)
      console.log("  未结 · 延后 " + show(owed.deferred) + " · 放弃 " + show(owed.dropped));
    // 签收这一行只在「各段都关上了」时才印：段没关时那一步还轮不到，
    // 印一句「缺少：S01.1 尚未关闭」只是把下一步已经说过的话说第二遍。
    // 段都关上了仍被挡住的（没有目标句、旧账本里的议题），那时才必须说出来。
    const shut = open.segments.length > 0 && open.segments.every((one) => one.closedAt !== null);
    if (!open.closeKind && shut) {
      const blockers = signBlockers(doc, open, config);
      // 签收这一行只说签收：写两件事就没人分得清哪一件是条件。审查在上面自己那一行说。
      console.log("  签收 " + (blockers.length === 0 ? "可行" : "缺少：" + blockers.join("；")));
    }
    const watch = pressure(open);
    if (watch && watch.tasks > 3) console.log("  提示 · 这一段有 " + watch.tasks + " 条，其中 " + watch.undecided + " 条待判定");
    // 堆着好几期等签时，逐个点不现实：面板的「全部档案」与计划段入口都能一次收完（一次 POST 带 sessions）。
    const pending = doc.sessions.filter((one) => one.id !== open.id && statusOf(one) === "awaiting");
    if (pending.length > 0) {
      // 入口没在跑时给一条能点的地址等于骗人：先说「没在跑」，再给命令；跑着才给地址。
      const live = readHub().runtime?.pid;
      const where = live
        ? "http://127.0.0.1:" + hubPort() + "/p/" + projectId(ROOT) + "/pulse/#/p/" + projectId(ROOT) + "/dossiers"
        : "入口没在跑：先 deed panel";
      console.log("  待签 · " + pending.map((one) => one.id).join("、") + "（" + pending.length + " 期）· 面板「全部档案」可以一次收完：" + where);
    }
    // 没立条目就动了项目文件：唯一一种真异常。照样量得到、照样说，但不拒也不回退——
    // 出路是补一条条目把它认领下来（那条条目的起点用上一个检查点，§17.1）。
    for (const line of loose(open, ROOT)) console.log("  " + line);
  }
  for (const one of doc.sessions)
    if (one.closedAt)
      console.log(
        "  归档 · " + one.id + " · " + (one.name?.text ?? one.title ?? "未命名") + " · " + (one.closeKind === "signed" ? (one.sign?.forced ? "强制签收" : "签收") : "搁下") + " · " + stamp0(one.closedAt) + "（deed session " + one.id + " 可继续）",
          );
  // F23：最后一份期签收之后，这一段下面的期就都关了——「没有开着的期」不等于闸门过了。
  // 这里问一句，不替人下结论：闸门写在方案里，账本里没有它的位置。
  const justClosed = doc.sessions.filter((one) => one.closedAt).at(-1);
  if (justClosed?.phase) {
    const ph = phaseById(doc.roadmap, justClosed.phase);
    if (ph && ph.status === "done")
      console.log(
        "  计划段 " + phaseLabel(ph) + " · 这一段的期都关了：退出闸门（写在方案里的那几条）满足了吗？" +
          "满足就 deed phase add P" + (phasesOf(doc.roadmap).length + 1) + " 往下走；还想在这一段继续做，deed open --phase " + ph.id,
      );
  }
  // init 写的那两条是基线，不是"有人改过设置"：每看一次状态都念一遍，读的人会去找谁动了手。
  // 老账本里这两条的字面量不一样（"init 收下的审查设置"），一律按前缀认：基线不是"有人改过"。
  for (const change of doc.changes) {
    const baseline = /^init 收下/u.test(String(change.why ?? ""));
    if (baseline && !full) continue;
    console.log(
      "  设置" + (baseline ? " 基线" : "改过") + " · " + change.key + " · " + stamp0(change.at) + " · " + change.by + " · " + change.why,
    );
  }
  const drift = configDrift(doc.config, readConfigFile(ROOT));
  if (drift.length > 0)
    console.log(
      "  设置 · 文件与账本不一致 · " + drift.map((one) => one.key).join("、") + "（规则只认账本；改设置用 deed init --force … --why）",
    );
  const step = nextAction(doc, config, open);
  console.log("");
  console.log("下一步 · " + step.who + " · " + step.what + "：" + step.text);
  // 下一步要改清单时，先给那份文件的路径和该写的那一行，再给命令：
  // 句子说「勾上这一条」，读者得知道在哪勾。路径只有这一层算得出来（core 不读盘）。
  // 两条交付路：submit 读整份清单（一个人做时用它），deliver 只交自己领的那一条（被领走时只有它能交）。
  // 两条都成立，可读者只看见其中一条命令——他不是每次都记得哪条对哪条。
  if (open && (step.kind === "deliver" || step.who === "worker"))
    console.log(
      "  两条路 · " +
        (step.who === "worker"
          ? "这一条已经被人领走：用 deed deliver <编号> --worker <名字> 交（submit 读整份清单，带不了 worker 身份）"
          : "没人领这一条：deed task done <编号> --claim \"…\" 一条命令就交完；多人做时先 deed claim，再由领的人 deed deliver；改清单再 submit 也成立"),
    );
  if (open && PLAN_EDITS.has(step.kind)) {
    const file = tasksOf(ROOT, open);
    if (fs.existsSync(file)) console.log("  清单 · " + rel(ROOT, file) + "（要改文件就这样改：勾上这一条，紧跟一行「交付：跑了什么、结果几比几」，再 deed submit）");
  }
  // 开段那一步最容易连撞三次：段标题留空、方框写 ?、标准只认两种写法（引号是字面的）。
  // 命令一条就做完（领号、开段、记标准），所以先给命令；要改文件的那三行跟在后面，作为另一条路。
  if (open && step.kind === "open-segment") {
    const file = tasksOf(ROOT, open);
    console.log("  两条路 · 上面那条命令开段并记下第一条；改文件的话照这三行写（段标题留空、方框写 ?）：");
    console.log("    ## 段");
    console.log("    - [?] 一条要说清的事");
    console.log("      标准：期望：npm test => 129 pass");
    console.log("  清单 · " + rel(ROOT, file));
  }
  console.log("  " + step.command);
  // 这一步还能敲哪些动词：与 state --json 的 next.allowed 是同一张表（core/policy/verbs）。
  const allowed = verbsFor(step.kind).filter((one) => one !== "help");
  if (allowed.length > 0) console.log("  可用 · " + allowed.join(" · ") + "（deed <动词> --help 看开关）");
  console.log("");
  if (!fs.existsSync(paths(ROOT).ledger)) console.log("还没有账本 · deed init 之后才有");
  else console.log("账本 " + events.length + " 条 · " + (path.relative(ROOT, paths(ROOT).ledger) || ".deed/ledger"));
  console.log("");
}

export { showState } from "./machine.mjs";

// The brief is the reviewer input: one file per verdict, never overwritten.
// The bytes are decided here, written only once the event is on disk -- a
// verdict that fold refuses must not leave a brief nobody will ever read.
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
    "   维护     deed check --ledger · deed check --gates · deed init --force --port " + port + " --why \"改动原因\"" +
      "  → 账本逐行重放、按设置顺序跑门、把改过的设置收进账本",
  ];
}
