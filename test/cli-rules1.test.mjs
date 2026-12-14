import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { launchSync } from "../lib/proc.mjs";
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
  addTask, deliverTask, undoDelivery, dropTask, startReview, answer, moreSegments , boot} from "./support/cli.mjs";


test("init binds the workspace, and opening an archive records its goal", () => {
  const cwd = workspace("init");
  const first = boot(cwd, "开始");
  assert.equal(first.status, 0);
  const config = JSON.parse(fs.readFileSync(path.join(cwd, ".deed", "config.json"), "utf8"));
  // 「哪些路径必须审」这一条声明撤掉了（§17.4）：审查没有门之后它没有读者。
  // 账本里留下的是门与端口两格，加上第一轮。
  assert.equal(config.review, undefined, "不再往配置里写审查路径");
  assert.deepEqual(config.gates, { commit: [], check: [] });
  assert.deepEqual(
    kinds(cwd),
    ["config.change", "config.change", "session.open", "goal.set"],
    "设置的基线（门、端口）、开出来的那份档案、目标句都落在账本里；轮次只由钩子记",
  );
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
  boot(cwd, "开始");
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
  const out = launchSync(process.execPath, [CLI, "init"], {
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
  launchSync("git", ["init", "-q"], { cwd, encoding: "utf8", env: { ...OFF, ...iso } });
  const out = launchSync(process.execPath, [CLI, "init"], { cwd, encoding: "utf8", env: { ...OFF, ...iso } });
  assert.equal(out.status, 1);
  assert.match(out.stderr, /身份/u);
  const email = launchSync("git", ["config", "user.email"], { cwd, encoding: "utf8", env: { ...OFF, ...iso } });
  assert.notEqual(email.status, 0, "deed 不替 git 写身份");
  assert.equal(fs.existsSync(path.join(cwd, ".deed")), false);
});


test("init says what else can be done, so one round can finish it", () => {
  const cwd = workspace("init-optional");
  const out = deed(cwd, "init", "--port", "7420");
  assert.equal(out.status, 0);
  for (const one of ["deed init --print-agents", "deed panel", "deed check --all", "deed check --ledger", "deed check --gates", "deed init --force"])
    assert.ok(out.stdout.includes(one), one + " 应该出现在 init 的反馈里");
  assert.match(out.stdout, /项目体检 13 条/, "认证那一条要说清它问的是 13 条：过了才算这个项目被 deed 认证");
  assert.match(out.stdout, /127\.0\.0\.1:7420/, "面板地址用这个工作区的端口");
  assert.match(out.stdout, /均为可选/, "说清楚不做也不会坏");
});


// 接入一个已经有规范的项目：把冲突面摊开，逐条说 deed 不重复管哪一件。
test("init lays out the specs the host already has, and says which ones deed leaves alone", () => {
  const cwd = workspace("init-neighbors");
  fs.writeFileSync(path.join(cwd, "AGENTS.md"), "# 规则\n", "utf8");
  fs.writeFileSync(path.join(cwd, "package.json"), JSON.stringify({ name: "host", scripts: { test: "node --test", lint: "eslint ." } }), "utf8");
  const out = deed(cwd, "init");
  assert.equal(out.status, 0);
  assert.match(out.stdout, /这个目录里已经有的规范（deed 不读、不改，也不重复管）/);
  assert.match(out.stdout, /AGENTS\.md/, "宿主已有的规则文件要点名");
  assert.match(out.stdout, /package\.json scripts/, "脚本要点名");
  assert.match(out.stdout, /期望：npm test => /, "并指出哪一条能换成机制（原来的 deed project --check 已经不在命令面上）");
});


test("a turn must say what was said", () => {
  const cwd = workspace("say");
  boot(cwd, "开始");
  assert.equal(deed(cwd, "say").status, 1);
});


// 期审整层撤掉了（D58）：各段的结论就是「这一期做成的样子」。一段也好、三段也好，
// 下一步都是签收——不再有人出一份只复述各段结局的期审清单。
test("a period signs on its segments' verdicts, with no period judgement to hand out", () => {
  const cwd = workspace("single-whole");
  boot(cwd, "开始");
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


test("a signed archive still takes work, and no verb invents an archive", () => {
  const cwd = workspace("closed");
  boot(cwd, "开始");
  addTask(cwd, "写文档", "读完能上手");
  // 交付之后活都有着落，这一段自己关上——审查是可选的，跳过不用写理由。
  assert.equal(deliverTask(cwd, "T1", "写完了", { file: "docs/a.md" }).status, 0);
  moreSegments(cwd);
  assert.equal(deed(cwd, "mechanism", "disable", "archive").status, 0, "这一条只看归档后还能接活，不让归档另开一期");
  signHere(cwd, "可以");
  // 签收只是归档：这一份还聚焦着，新活照收，它自己变回活跃（状态是算出来的）。
  assert.equal(addTask(cwd, "又一件", "x").status, 0, "归档的档案指回来就能接着写");
  assert.match(deed(cwd, "state").stdout, /状态 · 活跃/u, "写进新活，它自己从归档变回活跃");
  // 没有任何动词会凭空开一份档案。
  const fresh = workspace("virgin-step");
  deed(fresh, "init");
  const said = deed(fresh, "say", "开始");
  assert.equal(said.status, 1, "没有聚焦的档案时，记一轮不替它开一份");
  assert.match(said.stderr, /还没有聚焦的档案/u, "说清出口是 deed open / deed session");
});


// The threshold is a ledger fact. Editing the file used to be enough to loosen
// it without a trace; now the file is a mirror and the difference is reported.
test("the file on disk is a mirror: judgments read the threshold out of the ledger", () => {
  const cwd = workspace("config-drift");
  assert.equal(boot(cwd, "开始").status, 0);
  const configFile = path.join(cwd, ".deed", "config.json");
  const config = JSON.parse(fs.readFileSync(configFile, "utf8"));
  config.board.port = 7318;
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
  addTask(cwd, "改重放", "同账本同文档", "--files", "core/fold.mjs");
  deliverTask(cwd, "T1", "node --test");
  // 改文件不改变规则：板子上那句「文件与账本不一致」是这一条唯一的说法。
  assert.match(deed(cwd, "state").stdout, /设置 · 文件与账本不一致/, "文件与账本不一致由 state 说出来");
  assert.equal(deed(cwd, "init", "--force", "--why", "换个端口").status, 0);
  assert.doesNotMatch(deed(cwd, "state").stdout, /设置 · 文件与账本不一致/, "收进账本之后文件与账本一致");
  const last = readEvents(cwd).filter((one) => one.k === "config.change").at(-1);
  assert.equal(last.key, "board");
  assert.equal(last.why, "换个端口");
  assert.equal(last.to.port, 7318, "账本记的是改成什么样");
});


test("a workspace that never had an archive says that, not that the last one closed", () => {
  const cwd = workspace("virgin");
  assert.equal(deed(cwd, "init").status, 0, "接过 deed、但还一轮都没记");
  const run = deed(cwd, "state");
  assert.equal(run.status, 0);
  assert.match(run.stdout, /还没有档案/u);
  assert.doesNotMatch(run.stdout, /上一期已结束/u);
});


// 墙钟单独量会被机器负载带偏（一次跑了 13 秒，旁边还跑着别的项目的构建）。
// 所以量相对量：同一条命令先在不带锁的工作区跑一次当基准，带死锁的那一次不该比它多出一个等待预算。
const SPRINT = (cwd, title) => addTask(cwd, title, "能推事件", "--files", "core/serve.mjs");

test("a lock left by a dead process is taken at once, not after ten seconds", () => {
  const control = workspace("lock-control");
  boot(control, "开始");
  const base = Date.now();
  assert.equal(SPRINT(control, "写服务").status, 0);
  const baseline = Date.now() - base;
  const cwd = workspace("lock-dead");
  boot(cwd, "开始");
  fs.writeFileSync(path.join(cwd, ".deed", "ledger", "lock"), JSON.stringify({ pid: 999999, start: Date.now() }));
  const began = Date.now();
  const added = SPRINT(cwd, "写服务");
  const took = Date.now() - began;
  assert.equal(added.status, 0, "持有者不在了，锁就是一个残留文件");
  // 等待预算本身是 12 秒（lib/store.mjs 的 LOCK_WAIT_MS）：真等满的话，带锁那次会比基准多出好几秒。
  assert.ok(took < baseline + 4000, "不该为一把死锁等满等待预算：不带锁 " + baseline + "ms，带死锁 " + took + "ms");
  assert.deepEqual(
    kinds(cwd).filter((one) => !["config.change", "segment.plan", "session.open"].includes(one)),
    ["goal.set", "task.add"],
    "锁被接手之后落下的还是那两条（条目自己开出来的那段先不算）",
  );
});
// pid 会被系统复用：锁里那个号还「活着」（恰好发给了别的进程）时，只看 pid 就会一直等到超时。
// 因此还有一条与号无关的看法：锁龄超过正常写入的时间就是留下的锁。用本进程的号造一把旧锁来验它。
test("a stale lock whose pid got reused is still taken without waiting out the budget", () => {
  const control = workspace("lock-control-2");
  boot(control, "开始");
  const base = Date.now();
  assert.equal(SPRINT(control, "号没被复用").status, 0);
  const baseline = Date.now() - base;
  const cwd = workspace("lock-reused");
  boot(cwd, "开始");
  const lock = path.join(cwd, ".deed", "ledger", "lock");
  fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, start: Date.now() }));
  const old = new Date(Date.now() - 60000);
  fs.utimesSync(lock, old, old);
  const began = Date.now();
  const added = SPRINT(cwd, "号被复用了");
  const took = Date.now() - began;
  assert.equal(added.status, 0, added.stderr);
  assert.ok(took < baseline + 4000, "号还在不代表锁还在推进：基准 " + baseline + "ms，带旧锁 " + took + "ms");
});






// 账本可能比程序新：这一行是别人写下的真事，只是这本程序读不懂。
// 两种情形的话术和动作相反（升级 vs 挪走），所以不能共用一套。

test("a ledger written by a newer deed says so instead of calling itself broken", () => {
  const cwd = workspace("newer-ledger");
  boot(cwd, "开始");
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
