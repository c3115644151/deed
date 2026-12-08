import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { createHash } from "node:crypto";
import { workspace } from "./support/lib.mjs";
import { readEvents } from "../lib/store.mjs";
import { fold } from "../core/fold.mjs";
import { EVENT_VERSION, validateEvent } from "../core/events/index.mjs";
import { panelRecord, buildNow, watchedFiles } from "../lib/panel.mjs";
import { applyGate } from "../board/gates.mjs";
import { gatesOf } from "../core/policy/gates.mjs";
import {
  CLI, OFF, deed, later, gate, judgeAll, judgeHere, signHere, judged, kinds, briefs, proof,
  writeLines, planFile, writePlan, readPlan,
  setGoal, addTask, deliverTask, undoDelivery, dropTask,
  startReview , boot} from "./support/cli.mjs";

test("a line this deed cannot read, written by the same version, is told apart by what it means", () => {
  // 真事：加了 task.undo 但没升版本号，正在跑的老进程（同一个 0.2.0）把它读成坏账，
  // 还建议整行挪去 rejected——照做就是丢掉一条真交付。行自己的含义版本能分清。
  const cwd = workspace("meaning-version");
  boot(cwd, "开始");
  const shipped = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "..", "package.json"), "utf8")).version;
  const at = new Date().toISOString();
  writeLines(cwd, [
    { v: 1, at, k: "turn", s: "S01", who: "user", said: "开始" },
    { v: EVENT_VERSION + 1, at, k: "task.block", s: "S01", id: "T1", why: "新版本才有的事件", w: shipped },
  ]);
  const doctor = deed(cwd, "check", "--ledger");
  assert.equal(doctor.status, 1, "读不动还是读不动：不猜语义");
  assert.match(doctor.stdout, /账本比 deed 新/);
  assert.match(doctor.stdout, new RegExp(`事件含义第 ${EVENT_VERSION + 1} 版`));
  assert.doesNotMatch(doctor.stdout, /rejected/, "同一个版本号的旧程序不该叫人删新行");
  const state = deed(cwd, "state");
  assert.equal(state.status, 1);
  assert.match(state.stderr, /账本比 deed 新/);
});

test("an unknown verb is refused in one line, not a stack trace", () => {
  const cwd = workspace("unknown-verb");
  const run = deed(cwd, "watch");
  assert.equal(run.status, 1);
  assert.equal(run.stderr.trim(), "deed: 没有这个动作：watch（deed help 看全部）");
  assert.equal(/at ModuleJob|Refused/.test(run.stdout + run.stderr), false, "拒绝不该带调用栈");
});

test("a directory with no ledger cannot be written into, or read as if it were fine", () => {
  const cwd = workspace("unbound");
  const tick = deed(cwd, "say", "我先说一句");
  assert.equal(tick.status, 1);
  assert.equal(tick.stderr.trim(), "deed: 这个目录还没接 deed：先 deed init（没有设置基线的账本，读不出状态，也判不了任何一段）");
  assert.deepEqual(kinds(cwd), [], "被拒的那一轮一个字也不该写入账本");
  // 被拒是"什么都没发生"：拿锁时同时建出来的东西也得擦干净，否则明天有人
  // 看见 .deed/ 会以为这个目录接过了。
  assert.equal(fs.existsSync(path.join(cwd, ".deed")), false, "被拒的写操作不该在目录里留下 .deed/");

  const state = deed(cwd, "state");
  assert.equal(state.status, 0);
  assert.equal(state.stdout.includes("这个目录还没有接入 deed。先运行 deed init"), true);
  assert.equal(/下一步/.test(state.stdout), false, "没有设置基线时不该给下一步");

  const doctor = deed(cwd, "check", "--ledger");
  assert.equal(doctor.status, 0, "医生在没有账本时只说这一句，不报错");
  assert.match(doctor.stdout, /没有账本：deed init 之后才有/);
  assert.equal(fs.existsSync(path.join(cwd, ".deed")), false, "读也不行：看别人的目录不该建出 .deed/");
});

test("a take-back's shape is checked where it is written", () => {
  const base = { k: "task.undo", id: "T1", why: "说错了话", by: "agent" };
  assert.ok(validateEvent({ ...base, undoes: [] }), "什么也没记下的交付，撤回时是空数组");
  assert.ok(validateEvent({ ...base, undoes: [{ path: "a.txt" }] }), "账本只记被撤那条指着哪个文件");
  assert.throws(() => validateEvent({ ...base, undoes: "a.txt" }), /undoes 要是数组/);
  assert.throws(() => validateEvent({ ...base, undoes: [{}] }), /path/);
});

test("a flag given twice is refused instead of quietly keeping the last one", () => {
  const cwd = workspace("repeat-flag");
  boot(cwd, "开始");
  const twice = deed(cwd, "say", "第一句", "--session", "S01", "--session", "S01");
  assert.equal(twice.status, 1, "同一个参数写两遍要问清楚，不能只留最后一条");
  assert.match(twice.stderr, /--session 只收一个值/u);
  assert.equal(kinds(cwd).filter((one) => one === "turn").length, 0, "被拒的命令一条都不写");
});

// 轮次是你和用户之间的一轮对话：我自己做了什么不进轮次——那不是讨论，是交付。

test("a round belongs to the user, and an agent cannot open one", () => {
  const cwd = workspace("round-user-only");
  boot(cwd, "开始");
  const mine = deed(cwd, "say", "我改了三处", "--who", "agent");
  assert.equal(mine.status, 1);
  assert.match(mine.stderr, /不认 --who/u, "say 不收 --who：轮次只有人开口的那一轮");
  assert.equal(kinds(cwd).filter((one) => one === "turn").length, 0, "被拒的那轮不记账");
  assert.equal(deed(cwd, "say", "再改一处").status, 0, "不写 --who 就是替用户记");
  assert.match(deed(cwd, "state").stdout, /· 1 轮 ·/);
});

// 审查设置的一半是规模，而手工 --digest 常常指一份这次没动、但这条任务得担着的文件：
// 它不在工作区差里，不称就一直「称不出」，审查设置只好按要审算。

// 开关写错一个字：要认出来、说出写错的是哪个、猜最近的那个；一路静默吞掉是最坏的一种。
test("a flag one letter off is refused, and the nearest name is guessed", () => {
  const cwd = workspace("spec-guess");
  boot(cwd, "起点");
  const behind = deed(cwd, "topic", "一件事", "--bodys", "I1", "x");
  assert.equal(behind.status, 1, behind.stdout);
  assert.match(behind.stderr, /不认 --bodys/u);
  assert.match(behind.stderr, /--body/u);
  // 开关写在子命令的位置上：先说开关错在哪，不拿"子命令不存在"糊过去。
  const upfront = deed(cwd, "submit", "--runs", "node --test");
  assert.equal(upfront.status, 1, upfront.stdout);
  assert.match(upfront.stderr, /--run/u);
});

// 老账本里可能有一条封存没写理由（早先的 CLI 不校验）：理由为空时只印那半句，
// 不能补一对空括号出来——那会让人以为是排版坏了，而不是"当时没写"。
// 签收那一刻把「这一期连目标句都没有」摆出来：不是拦，是让代价可见。
test("signing says when a period has no goal to sign against", () => {
  const cwd = workspace("sign-no-decide");
  deed(cwd, "init");
  deed(cwd, "open");
  addTask(cwd, "写文档", "读完能上手");
  deliverTask(cwd, "T1", "写完了", { file: "docs/a.md" });
  assert.equal(signHere(cwd, "可以").status, 0);
  const signed = signHere(cwd, "再来一次");
  assert.equal(signed.status, 1, "这一期已经结束了");
  // 签过的一期：状态屏不再说「签收 可行」，下一步是开新一期。
  const after = deed(cwd, "state").stdout;
  assert.doesNotMatch(after, /签收 可行/u);
  assert.match(after, /下一步 · user · 开新一期/u);
  // 先看签收那一刻说了什么：这一期还没有目标句，它要说出来。
  const again = workspace("sign-no-decide-2");
  deed(again, "init");
  deed(again, "open");
  addTask(again, "写文档", "读完能上手");
  deliverTask(again, "T1", "写完了", { file: "docs/a.md" });
  const out = signHere(again, "可以");
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /这一期还没有目标句/, "空的尺子要点名");
});

// agent 代签是例外：当事人开口才走，且执行前先提醒一次——不给 --yes 一个字也不记。
// 记下的那一条落 via:"cmd"、forced:true，读账本的人分得清「人按的」与「程序代签的」。
test("the forced sign warns first, records the words, and is marked as forced", () => {
  const cwd = workspace("ask-channel");
  boot(cwd, "开始");
  addTask(cwd, "甲", "能跑");
  deliverTask(cwd, "T1", "跑：node --version", { file: "a.mjs" });
  const warned = deed(cwd, "sign", "--force", "--words", "这一期就到这");
  assert.equal(warned.status, 1, "不带 --yes 只提醒");
  assert.match(warned.stderr, /--yes/u);
  assert.equal(readEvents(cwd).some((one) => one.k === "sign"), false, "提醒那一次不记账");
  assert.equal(deed(cwd, "sign", "--force", "--words", "这一期就到这", "--yes").status, 0);
  const sign = readEvents(cwd).find((one) => one.k === "sign");
  assert.equal(sign.via, "cmd");
  assert.equal(sign.words, "这一期就到这");
  assert.equal(sign.forced, true);
});

// 旧账本里封存是另一种结局（第 50 版及以前）：它可能没写理由（早先的 CLI 不校验）。
// 这样的行照读；签收时那句「没经过审查」只印段号，不补一对空括号。
test("a legacy sealed segment with no reason written says what it is, without empty brackets", () => {
  const cwd = workspace("seal-why-blank");
  boot(cwd, "把文档写完");
  setGoal(cwd, "把文档写完");
  addTask(cwd, "写文档", "读完能上手");
  assert.equal(deliverTask(cwd, "T1", "写完了", { file: "docs/a.md" }).status, 0);
  // 旧行：第 50 版的免审封存，理由那一格是空的。今天的写者已经不产生这一行。
  writeLines(cwd, [{ v: 50, at: new Date().toISOString(), k: "segment.seal", s: "S01", segment: "S01.1", by: "agent" }]);
  const signed = signHere(cwd, "可以");
  assert.equal(signed.status, 0, signed.stderr);
  assert.match(signed.stdout, /没经过审查 · S01\.1/, "这一行照旧要露面");
  // 理由缺的是 undefined 而不是空串：两种形状都不许露出来，否则守卫被删掉也没人知道
  assert.doesNotMatch(signed.stdout, /（）|undefined/u, "没有理由就不该有括号，也不该露出 undefined");
});

// 项目区是整批替换的：写一个盘上没有的目录，等于把一条边界声明成空话——要在写的这一刻就拒。
test("a declared area that is not on disk is refused instead of silently kept", () => {
  const cwd = workspace("project-area-typo");
  boot(cwd, "开始");
  fs.mkdirSync(path.join(cwd, "core"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "core", "x.mjs"), "export const x = 1;\n", "utf8");
  const bad = deed(cwd, "project", "--shape", "software", "--area", "core|source");
  assert.equal(bad.status, 1, bad.stdout + bad.stderr);
  assert.match(bad.stderr, /这个目录在盘上不存在：core\|source/u);
  const good = deed(cwd, "project", "--shape", "software", "--area", "core:source,node_modules:source");
  assert.equal(good.status, 1, "一次只写一条会把别的区冲掉，所以写错的目录同样要拒");
  assert.match(good.stderr, /node_modules/u);
  assert.equal(deed(cwd, "project", "--shape", "software", "--area", "core:source").status, 0);
});