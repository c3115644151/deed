import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { spawn, spawnSync } from "node:child_process";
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
  addTask, deliverTask, undoDelivery, dropTask, startReview, answer, moreSegments } from "./support/cli.mjs";


test("init binds the workspace and records the first turn", () => {
  const cwd = workspace("init");
  const first = deed(cwd, "init", "--said", "开始");
  assert.equal(first.status, 0);
  const config = JSON.parse(fs.readFileSync(path.join(cwd, ".deed", "config.json"), "utf8"));
  // 「哪些路径必须审」这一条声明撤掉了（§17.4）：审查没有门之后它没有读者。
  // 账本里留下的是门与端口两格，加上第一轮。
  assert.equal(config.review, undefined, "不再往配置里写审查路径");
  assert.deepEqual(config.gates, { commit: [], check: [] });
  assert.deepEqual(kinds(cwd), ["config.change", "config.change", "turn"], "审查设置的基线也落在账本里");
});


// 一条只读的问句不该在这个工作区里留下任何东西：.deed/ 出现就等于「已经接过了」，
// 而接入只属于 init 这一步。接过之后也一样——体检是问句，不是事实。
test("a check leaves no trace, before or after the workspace is connected", () => {
  const cwd = workspace("check-no-deed");
  const out = deed(cwd, "check");
  assert.equal(out.status, 0);
  assert.equal(fs.existsSync(path.join(cwd, ".deed")), false, "问一句不该长出 .deed/");
  const all = deed(cwd, "check", "--all");
  assert.equal(all.status, 0);
  assert.equal(fs.existsSync(path.join(cwd, ".deed")), false, "连 --all 也一样");
  deed(cwd, "init", "--said", "开始");
  assert.equal(deed(cwd, "check", "--all").status, 0);
  // .deed/tmp/ 是系统自己的临时根（交付的运行缓存、审查者的临时区），init 会建它；
  // 这里说的是体检不往里写：接过之后也不该多出一份体检的历史。
  assert.equal(fs.existsSync(path.join(cwd, ".deed", "tmp", "checks.jsonl")), false);
  assert.equal(fs.existsSync(path.join(cwd, ".deed")), true, "但 init 建的 .deed/ 要在");
});


// git 是硬前提，不是「有更好」：没有它，deed 量不出一次交付动了什么。
// 这一步只问，不替人装、不替人配。
test("init says git is missing, instead of pretending git ran and failed", () => {
  const cwd = workspace("no-git", { git: false });
  const out = spawnSync(process.execPath, [CLI, "init"], {
    cwd,
    encoding: "utf8",
    env: { ...OFF, PATH: "C:/Windows/System32;C:/Windows" },
  });
  assert.equal(out.status, 1);
  assert.match(out.stderr, /没有 git/);
  assert.equal(fs.existsSync(path.join(cwd, ".deed")), false, "停在这一步，什么都不建");
});


// 身份是 git 自己的事：检查点要作者与提交者，但配不配、配成什么归 git。
// deed 只问一句能不能落成对象，不能就停下——它不替人往仓库里写 user.name/user.email。
test("init refuses a git without identity, and does not write one itself", () => {
  const cwd = workspace("no-identity", { git: false });
  const iso = { GIT_CONFIG_GLOBAL: path.join(cwd, "empty-global"), GIT_CONFIG_SYSTEM: path.join(cwd, "empty-system") };
  spawnSync("git", ["init", "-q"], { cwd, encoding: "utf8", env: { ...OFF, ...iso } });
  const out = spawnSync(process.execPath, [CLI, "init", "--said", "开始"], { cwd, encoding: "utf8", env: { ...OFF, ...iso } });
  assert.equal(out.status, 1);
  assert.match(out.stderr, /身份/u);
  const email = spawnSync("git", ["config", "user.email"], { cwd, encoding: "utf8", env: { ...OFF, ...iso } });
  assert.notEqual(email.status, 0, "deed 不替 git 写身份");
  assert.equal(fs.existsSync(path.join(cwd, ".deed")), false);
});


test("init says what else can be done, so one round can finish it", () => {
  const cwd = workspace("init-optional");
  const out = deed(cwd, "init", "--said", "开始", "--port", "7420");
  assert.equal(out.status, 0);
  for (const one of ["deed init --print-agents", "deed panel", "deed check --all", "deed check --ledger", "deed check --gates", "deed init --force"])
    assert.ok(out.stdout.includes(one), one + " 应该出现在 init 的反馈里");
  assert.match(out.stdout, /项目体检 13 条/, "认证那一条要说清它问的是 13 条：过了才算这个项目被 deed 认证");
  assert.match(out.stdout, /127\.0\.0\.1:7420/, "面板地址用这个工作区的端口");
  assert.match(out.stdout, /都可选/, "说清楚不做也不会坏");
});


// 接入一个已经有规范的项目：把冲突面摊开，逐条说 deed 不重复管哪一件。
test("init lays out the specs the host already has, and says which ones deed leaves alone", () => {
  const cwd = workspace("init-neighbors");
  fs.writeFileSync(path.join(cwd, "AGENTS.md"), "# 规则\n", "utf8");
  fs.writeFileSync(path.join(cwd, "package.json"), JSON.stringify({ name: "host", scripts: { test: "node --test", lint: "eslint ." } }), "utf8");
  const out = deed(cwd, "init", "--said", "开始");
  assert.equal(out.status, 0);
  assert.match(out.stdout, /这个目录里已经有的规范（deed 不读、不改，也不重复管）/);
  assert.match(out.stdout, /AGENTS\.md/, "宿主已有的规则文件要点名");
  assert.match(out.stdout, /package\.json scripts/, "脚本要点名");
  assert.match(out.stdout, /期望：npm test => /, "并指出哪一条能换成机制（原来的 deed project --check 已经不在命令面上）");
});


test("a turn must say what was said", () => {
  const cwd = workspace("say");
  deed(cwd, "init", "--said", "开始");
  assert.equal(deed(cwd, "say").status, 1);
});


// 期审整层撤掉了（D58）：各段的结论就是「这一期做成的样子」。一段也好、三段也好，
// 下一步都是签收——不再有人出一份只复述各段结局的期审清单。
test("a period signs on its segments' verdicts, with no period judgement to hand out", () => {
  const cwd = workspace("single-whole");
  deed(cwd, "init", "--said", "开始");
  fs.mkdirSync(path.join(cwd, "core"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "core", "a.mjs"), "a\n");
  addTask(cwd, "甲", "能跑", "--files", "core/a.mjs");
  deliverTask(cwd, "T1", "node --test");
  assert.equal(startReview(cwd, "S01.1").status, 0);
  assert.equal(
    answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] }).status,
    0,
    "结论写在结论文件里，--submit 记账",
  );
  assert.match(deed(cwd, "state").stdout, /下一步 · user · 签收/, "审查通过、活都有着落：这一段自己关了，下一步是签收");

  // 补到三段：这时也没有「这一期做成的样子」要另判，下一步仍旧是签收。
  moreSegments(cwd, 3);
  const state = deed(cwd, "state").stdout;
  assert.match(state, /下一步 · user · 签收/, "三段之后也还是签收");
  assert.doesNotMatch(state, /开始期审|review --all/u, "下一步不指到任何「整期再看一次」的活");
  const unknown = deed(cwd, "review", "--all");
  assert.equal(unknown.status, 1, "没有整期这一档：--all 只是个认不出的开关");
  assert.match(unknown.stderr, /不认 --all/u);
  assert.equal(signHere(cwd, "可以").status, 0);
});


// PowerShell 5.1 会把 --did "" 变成裸开关，账本落 did: true，读起来像"这轮做过事"。
test("a turn cannot record a did it never wrote", () => {
  assert.throws(() => validateEvent({ k: "turn", who: "user", said: "开始", did: 5 }), /did/);
  assert.ok(validateEvent({ k: "turn", who: "user", said: "开始", did: true }));
  assert.ok(validateEvent({ k: "turn", who: "user", said: "开始", did: "跑了一遍测试" }));
});


test("a closed period cannot be written into, and no verb invents a new one", () => {
  const cwd = workspace("closed");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "写文档", "读完能上手");
  // 交付之后活都有着落，这一段自己关上——审查是可选的，跳过不用写理由。
  assert.equal(deliverTask(cwd, "T1", "写完了", { file: "docs/a.md" }).status, 0);
  moreSegments(cwd);
  signHere(cwd, "可以");
  const after = readEvents(cwd).length;
  const stray = addTask(cwd, "又一件", "x");
  assert.equal(stray.status, 1, "签收之后不能靠清单开新期");
  assert.match(stray.stderr, /没有在推进的会话|已经签收/u, "签收之后清单开不出新一期：得先有一轮");
  assert.equal(readEvents(cwd).length, after);
  assert.equal(deed(cwd, "say", "新的一轮").status, 0, "只有一轮对话能开新期");
  assert.equal(addTask(cwd, "又一件", "x").status, 0);
  // The turn that opens a period carries no pointer: it is the birth itself.
  const events = readEvents(cwd);
  const signAt = events.map((one) => one.k).lastIndexOf("sign");
  const afterSign = events.slice(signAt + 1);
  assert.deepEqual(afterSign.map((one) => one.k), ["turn", "segment.plan", "task.add"], "签收之后只多一轮与它开出的新条目（条目自己开一段）");
  assert.equal(afterSign[0].s ?? "-", "-", "开新期的那一轮没有指向前一期");
  assert.equal(afterSign.at(-1).s, "S02", "新活落在新一期");
});


// The threshold is a ledger fact. Editing the file used to be enough to loosen
// it without a trace; now the file is a mirror and the difference is reported.
test("the file on disk is a mirror: judgments read the threshold out of the ledger", () => {
  const cwd = workspace("config-drift");
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
  const configFile = path.join(cwd, ".deed", "config.json");
  const config = JSON.parse(fs.readFileSync(configFile, "utf8"));
  config.board.port = 7318;
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
  addTask(cwd, "改重放", "同账本同文档", "--files", "core/fold.mjs");
  deliverTask(cwd, "T1", "node --test");
  // 改文件不改变规则：板子上那句「文件与账本不一致」是这一条唯一的说法。
  assert.match(deed(cwd, "state").stdout, /审查设置 文件与账本不一致/, "文件与账本不一致由 state 说出来");
  assert.equal(deed(cwd, "init", "--force", "--why", "换个端口").status, 0);
  assert.doesNotMatch(deed(cwd, "state").stdout, /审查设置 文件与账本不一致/, "收进账本之后文件与账本一致");
  const last = readEvents(cwd).filter((one) => one.k === "config.change").at(-1);
  assert.equal(last.key, "board");
  assert.equal(last.why, "换个端口");
  assert.equal(last.to.port, 7318, "账本记的是改成什么样");
});


test("a workspace that never had a session says that, not that the last one closed", () => {
  const cwd = workspace("virgin");
  assert.equal(deed(cwd, "init").status, 0, "接过 deed、但还一轮都没记");
  const run = deed(cwd, "state");
  assert.equal(run.status, 0);
  assert.match(run.stdout, /还没有会话/);
  assert.doesNotMatch(run.stdout, /上一期已结束/);
});


test("a lock left by a dead process is taken at once, not after ten seconds", () => {
  const cwd = workspace("lock-dead");
  deed(cwd, "init", "--said", "开始");
  fs.writeFileSync(path.join(cwd, ".deed", "log", "lock"), JSON.stringify({ pid: 999999, start: Date.now() }));
  const began = Date.now();
  const added = addTask(cwd, "写服务", "能推事件", "--files", "core/serve.mjs");
  assert.equal(added.status, 0, "持有者不在了，锁就是一个残留文件");
  // 等待预算本身是 10 秒（lib/store.mjs 的 LOCK_WAIT_MS）。这里量的是墙钟，含子进程启动：
  // 几个测试文件并行跑时启动会被算进来，留到 8 秒仍分得清「一进来就接手」与「等满预算」。
  assert.ok(Date.now() - began < 8000, "不该为一把死锁等满等待预算（10 秒）");
  assert.deepEqual(
    kinds(cwd).filter((one) => one !== "config.change" && one !== "segment.plan"),
    ["turn", "task.add"],
    "锁被接手之后落下的还是那两条（条目自己开出来的那段先不算）",
  );
});






// 账本可能比程序新：这一行是别人写下的真事，只是这本程序读不懂。
// 两种情形的话术和动作相反（升级 vs 挪走），所以不能共用一套。

test("a ledger written by a newer deed says so instead of calling itself broken", () => {
  const cwd = workspace("newer-ledger");
  deed(cwd, "init", "--said", "开始");
  writeLines(cwd, [{ v: 1, at: new Date().toISOString(), k: "task.block", s: "S01", id: "T1", why: "0.9 才有的事件", w: "9.9.9" }]);
  const doctor = deed(cwd, "check", "--ledger");
  assert.equal(doctor.status, 1, "读不动就是读不动：不猜语义");
  assert.match(doctor.stdout, /账本比 deed 新/);
  assert.match(doctor.stdout, /升级 deed/);
  assert.doesNotMatch(doctor.stdout, /移到 \.deed\/log\/rejected/, "账本新的时候指去挪走，等于让人删真事");
  const state = deed(cwd, "state");
  assert.equal(state.status, 1);
  assert.match(state.stderr, /账本比 deed 新/);
});
