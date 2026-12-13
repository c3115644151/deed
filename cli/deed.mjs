#!/usr/bin/env node
// 命令面只做一件事：认出动词，把参数交给它。每个动词在自己的文件里，规则在 core/。
//
// 一个动作的顺序在动词里：先重放，再写入账本。会被拒的动作一个字也不进账本，
// 所以一次手滑（交付两遍、判一个已封的段）不会把工作区写死。
import { currentVersion } from "../lib/version.mjs";

import { ROOT, reject } from "./session.mjs";
import { guardAsync } from "./session/report.mjs";
import { fail } from "./session/report.mjs";
import { repoGuard } from "./init/git.mjs";
import { existsSync } from "node:fs";
import { paths } from "../lib/store.mjs";

import { GROUPS, HEAD, ORDER, SPEC, closest } from "./spec.mjs";

import init from "./verbs/init.mjs";
import settings from "./verbs/settings.mjs";
import open from "./verbs/open.mjs";
import focus from "./verbs/focus.mjs";

import say from "./verbs/say.mjs";
import reply from "./verbs/reply.mjs";
import goal from "./verbs/goal.mjs";
import name from "./verbs/name.mjs";
import memo from "./verbs/memo.mjs";
import sessions from "./verbs/sessions.mjs";
import project from "./verbs/project.mjs";
import roadmap from "./verbs/roadmap.mjs";
import phase from "./verbs/phase.mjs";
import govern from "./verbs/govern.mjs";
import delegate from "./verbs/delegate.mjs";
import claim from "./verbs/claim.mjs";
import release from "./verbs/release.mjs";
import deliver from "./verbs/deliver.mjs";
import map from "./verbs/map.mjs";
import plan from "./verbs/plan.mjs";
import submit from "./verbs/submit.mjs";
import review from "./verbs/review.mjs";
import sign from "./verbs/sign.mjs";
import state from "./verbs/state.mjs";
import check from "./verbs/check.mjs";
import mechanism from "./verbs/mechanism.mjs";

import serve from "./verbs/serve.mjs";
import diff from "./verbs/diff.mjs";

import panel from "./verbs/panel.mjs";
import hub from "./verbs/hub.mjs";
import projects from "./verbs/projects.mjs";

// 帮助按三种状态分组：讨论、执行、验收，后面是管理面。组是 SPEC 里的一处数据，
// 帮助不再手抄一遍清单。
// 帮助是一张地图，不是手册：每个动词一行，开关与细节留给 deed <动词> --help。
// 把三十个动词的全部开关一次印出来（七十多行），第一次用的人只会读不到「从哪开始」。
const HELP = [
  ...HEAD,
  "",
  ...GROUPS.flatMap((group) => [
    "",
    "── " + group.title + " ──",
    // 只点最常用的开关：一个动词的全表在 deed <动词> --help，地图上多一列就没人读了。
    ...group.verbs.map((one) => SPEC[one].usage[0] + (SPEC[one].common ? "   · " + SPEC[one].common : "")),
  ]),
  "",
  "每个动词的开关与那几行：deed <动词> --help",
  "所有写操作都先重放后写入账本：会被拒的动作一个字也不会进账本。",
].join("\n");

const commands = { init, settings, open, focus, say, reply, goal, name, memo, sessions, project, roadmap, phase, govern, delegate, claim, release, deliver, map, check, plan, submit, review, sign, state, diff, serve, panel, hub, projects, mechanism };
const [verb, ...rest] = process.argv.slice(2);
// 执行层入口：账本在、仓库不在，就不该往下走（§17.1）。
const repoLine = repoGuard(ROOT, existsSync(paths(ROOT).ledger));
if (repoLine && !["init", "serve", "panel", "hub", "projects", "help"].includes(verb)) {
  reject(repoLine);
  process.exit(1);
}
// HELP 里有的动词不带参数（state、doctor），那一行没有尾空格；
// 要求尾空格会把它们漏掉，再回落成整本帮助。
const usageOf = (one) => SPEC[one]?.usage ?? [];
// `deed review --help` used to hand out a brief: asking what a verb takes is
// not asking it to do the thing.
if (rest.some((one) => one === "--help" || one === "-h")) {
  const lines = usageOf(verb);
  console.log(lines.length > 0 ? [lines[0], ...lines.slice(1)].join("\n") : HELP);
  process.exit(0);
}
if (verb === "help" || verb === "--help") {
  console.log(HELP);
  process.exit(0);
}
// 空手敲 deed 的多半是 agent，它要的是「我在哪、下一步是什么」，不是四十五行地图。
// 没接入的目录也一样：deed state 那一屏的头一句就是「先运行 deed init」，地图里 32 条动词
// 那一条也跑不了——把第一屏交给一句准确的话，而不是一张要用的人先会读的表。
if (!verb) {
  await state([]);
  console.log("");
  console.log("全部动作：deed help · 某个动作的开关：deed <动词> --help");
  process.exit(0);
}
// Asked before the verb table: this is the program talking about itself, and a
// missing answer is the first thing a fresh install trips over.
if (verb === "--version" || verb === "-v" || verb === "version") {
  console.log(currentVersion());
  process.exit(0);
}
// An unknown verb is refused, not thrown: fail() raises, and the raise would
// reach the terminal as a stack trace with nobody left to swallow it.
// 改过名的动作：拒绝，并把新写法写在拒绝里。留着旧名比删掉更糟——
// 两条路通向同一件事，读账本的人就分不清哪条是真入口。
const MOVED = {
  tick: "原文只由宿主钩子交来：deed say --from <宿主>:<会话>:<消息号>",
  doctor: "deed check --ledger",
  verify: "deed check --ledger",
  gate: "deed check --gates",
  ask: "这个概念撤了：要点写进速记 .deed/sessions/<档案>/discuss/notes.md",
  topic: "议题那一层撤了：讨论只留速记与可选的计划文档",
  brief: "deed state（要全部：deed state --full）",
  task: "条目写在清单里：deed submit 领号，改完再 deed submit；撤回 = 去掉勾并写理由，放弃 = 方框改成 ~",
};
const command = commands[verb];
if (!command && MOVED[verb]) {
  const why = verb + " 已经改成 " + MOVED[verb] + "（deed help 看全部）";
  reject(why);
  process.exit(1);
}
if (!command) {
  // 敲错一个字母、或者按习惯敲 status / done，都是常态：先猜最近的那个，猜不到再说没有。
  const guess = closest(verb, ORDER);
  const why = "没有这个动作：" + verb + (guess ? "（想敲的是 deed " + guess + "？）" : "") + "（deed help 看全部）";
  reject(why);
  process.exit(1);
}
try {
  await guardAsync(() => command(rest));
} catch (err) {
  throw err;
}

