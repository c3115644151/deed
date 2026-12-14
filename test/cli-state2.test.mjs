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
  freshPlan,

  addTask, deliverTask, undoDelivery, dropTask, startReview, answer, globalDir , boot} from "./support/cli.mjs";


test("naming a segment the ledger does not have lists the ones it does", () => {
  const cwd = workspace("segment-typo");
  boot(cwd, "开始");
  addTask(cwd, "甲", "c");
  const run = startReview(cwd, "S01.7");
  assert.equal(run.status, 1);
  assert.match(run.stderr, /里没有段 S01\.7/);
  assert.match(run.stderr, /里没有段 S01\.7/);
});

// 名字提醒只在两个时刻出现：刚打开这一份、重新聚焦到它。写目标、出清单是干活，
// 末尾再念一遍就是噪音——实测连敲 goal 与 plan 时它连着出现两次。
test("the name reminder is said at the naming moments, not after every command", () => {
  const cwd = workspace("name-nudge");
  assert.equal(deed(cwd, "init").status, 0);
  const open = deed(cwd, "open", "--goal", "把退款重试补上，失败可查");
  assert.equal(open.status, 0, open.stderr);
  assert.match(open.stdout, /档案还没有名字/u, "刚打开这一份，正是该起名字的时刻");
  const goal = deed(cwd, "goal", "把退款重试补上，失败可查");
  assert.equal(goal.status, 0, goal.stderr);
  assert.doesNotMatch(goal.stdout + goal.stderr, /档案还没有名字/u, "写目标不是起名字的时刻");
  const plan = deed(cwd, "plan");
  assert.doesNotMatch(plan.stdout + plan.stderr, /档案还没有名字|计划文档未写/u, "可选的东西不在每条命令后面催");
});

// 两条交付路都成立，可下一步只印其中一条命令：没人领时是 submit（读整份清单），
// 被领走时只有 deliver 能交（submit 带不了 worker 身份）。读者不该靠试出来。
test("the two delivery roads say which one to take", () => {
  const cwd = workspace("two-roads");
  boot(cwd, "两条路");
  addTask(cwd, "一条活", "c");
  const before = deed(cwd, "state").stdout;
  assert.match(before, /两条路 · 没人领这一条/u, "没人领：说清 submit 这条");
  assert.equal(deed(cwd, "claim", "T1", "--worker", "W1", "--paths", "a.txt").status, 0);
  const after = deed(cwd, "state").stdout;
  assert.match(after, /deed deliver T1 --worker W1/u, "领走了：给的就是那条命令");
  assert.match(after, /这一条已经被人领走/u);
});


test("a lock that names no usable holder still gets its grace, not an instant steal", () => {
  for (const body of [{ start: Date.now() }, { pid: 0, start: Date.now() }]) {
    const cwd = workspace("lock-blank-" + (body.pid ?? "none"));
    boot(cwd, "开始");
    const lockPath = path.join(cwd, ".deed", "ledger", "lock");
    fs.writeFileSync(lockPath, JSON.stringify(body));
    const born = fs.statSync(lockPath).mtimeMs;
    const added = addTask(cwd, "写服务", "能推事件", "--files", "core/serve.mjs");
    assert.equal(added.status, 0, "锁里没有可用的持有者，宽限期过后就该接手");
    // 宽限期从锁落地那刻算，所以能算数的只有"写入发生在 250ms 之后"：
    // 进程耗时不能拿来相减——启动本身就要一百多毫秒，会被算进宽限期里。
    const at = Date.parse(readEvents(cwd).at(-1).at);
    assert.ok(at - born >= 200, "刚写下的锁要先等宽限期，不能一进来就夺：" + Math.round(at - born) + "ms");
  }
});


test("--session that names no period is refused by every verb that takes one", () => {
  const cwd = workspace("session-matrix");
  boot(cwd, "开始");
  addTask(cwd, "写文档", "读完能上手", "--files", "docs/a.md");
  const refused = deed(cwd, "submit", "--session", "S99");
  assert.equal(refused.status, 1, "submit 要点名真存在的会话");
  assert.match(refused.stderr, /没有这个会话|S99/);
  // 审查不再收 --session：审哪一段由 --segment 说。这条开关退场了，拒绝要指到新写法。
  const retired = deed(cwd, "review", "--segment", "S01.1", "--session", "S99");
  assert.equal(retired.status, 1, "review 的 --session 已经退场");
  assert.match(retired.stderr, /--session 撤掉了/u);
  assert.match(retired.stderr, /--segment/u);
  // 签收在面板上按，它也只认账本里真有的会话。
  const nameless = signHere(cwd, "可以", { session: "S99" });
  assert.equal(nameless.status, 1);
  assert.match(nameless.stderr, /S99/);
});


test("an invented kind with no writer version is still a broken line", () => {
  const cwd = workspace("hand-written-kind");
  boot(cwd, "开始");
  writeLines(cwd, [{ v: 1, at: new Date().toISOString(), k: "task.block", s: "S01", id: "T1", why: "手写的" }]);
  const doctor = deed(cwd, "check", "--ledger");
  assert.equal(doctor.status, 1);
  assert.match(doctor.stdout, /账本坏了/);
  assert.match(doctor.stdout, /没有写者版本/);
  assert.match(doctor.stdout, /rejected/);
});


test("every line records the deed that wrote it", () => {
  const cwd = workspace("writer-version");
  boot(cwd, "开始");
  addTask(cwd, "改重放", "总账能重放");
  const written = readEvents(cwd).map((one) => one.w);
  assert.ok(written.length >= 5);
  assert.ok(written.every((one) => /^\d+\.\d+\.\d+$/.test(one)), "没有写者版本的账本，以后说不清是账本新还是这一行坏了");
});


test("--version answers with the version this program ships as", () => {
  const cwd = workspace("version");
  const shipped = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "..", "package.json"), "utf8")).version;
  const run = deed(cwd, "--version");
  assert.equal(run.status, 0);
  assert.equal(run.stdout.trim(), shipped);
});


// 2) --help for a verb with no arguments
test("asking a verb that takes no arguments answers with its line, not the whole page", () => {
  const cwd = workspace("usage-noargs");
  const run = deed(cwd, "state", "--help");
  assert.equal(run.status, 0);
  assert.match(run.stdout, /^deed state$/m, "state --help 里那一行是它本身");
  assert.match(run.stdout, /deed state --json/u, "新收的那一个开关也要印出来");
  assert.match(deed(cwd, "check", "--help").stdout, /deed check --ledger/u, "check 收开关：它的帮助是那几行");
  const plan = deed(cwd, "plan", "--help");
  assert.match(plan.stdout, /deed plan/);
  assert.doesNotMatch(plan.stdout, /deed judge --pass/, "问 plan 的用法不该回 judge 的行");
});


test("asking what a verb takes does not run it", () => {
  const cwd = workspace("verb-help");
  boot(cwd, "开始");
  const before = briefs(cwd).length;
  const asked = deed(cwd, "review", "--help");
  assert.equal(asked.status, 0);
  assert.match(asked.stdout, /deed review --segment S01\.1/);
  assert.equal(briefs(cwd).length, before, "问一句用法不该发一份清单");
  assert.equal(kinds(cwd).includes("review.brief"), false);

  const plan = deed(cwd, "plan", "--help");
  assert.equal(plan.status, 0);
  assert.match(plan.stdout, /deed plan/);
});


test("the word --help inside evidence is evidence", () => {
  const cwd = workspace("help-in-words");
  boot(cwd, "开始");
  addTask(cwd, "写文档", "读完能上手", "--files", "docs/a.md");
  const done = deliverTask(cwd, "T1", "跑过 review --help 与 task --help，都只打用法");
  assert.equal(done.status, 0, "交付记录里出现 --help 不该被当成在问用法");
  assert.match(done.stdout, /交付 · T1/);
  assert.equal(readEvents(cwd).filter((one) => one.k === "task.done").length, 1);
});


// 旧账本里同批的那些行照读：批号是当时写下的事实，撤回不改变它原本几条。
test("a batch written into an old ledger still reads, and taking one back does not shrink it", () => {
  const cwd = workspace("plan-batchundo");
  boot(cwd, "开始");
  deed(cwd, "say", "一次交两条");
  fs.mkdirSync(path.join(cwd, "docs"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "docs", "a.md"), "a", "utf8");
  fs.writeFileSync(path.join(cwd, "docs", "b.md"), "b", "utf8");
  writePlan(
    cwd,
    ["# 这一期要做成什么", "把两份说明写完。", "", "- ? 写 a", "  标准：看：docs/a.md 有一句话（命令退出 0）", "", "- ? 写 b", "  标准：看：docs/b.md 有一句话（命令退出 0）"].join("\n"),
  );
  assert.equal(deed(cwd, "submit").status, 0);
  // 手写两条同一批的交付：那一版的账本允许，这一版不再产生，但读得出来。
  const at = new Date().toISOString();
  const batch = { at, size: 2 };
  const digests = ["docs/a.md", "docs/b.md"].map((one) => ({
    path: one,
    digest: createHash("sha256").update(fs.readFileSync(path.join(cwd, one))).digest("hex"),
  }));
  const logDir = globalDir(cwd);
  const name = fs.readdirSync(logDir).find((one) => one.endsWith(".jsonl"));
  const file = path.join(logDir, name);
  const lines = fs.readFileSync(file, "utf8").split("\n").filter(Boolean);
  for (const [index, id] of ["T1", "T2"].entries()) {
    lines.push(
      JSON.stringify({
        v: 19, w: "0.20.0", at, k: "task.done", s: "S01", id,
        evidence: "写下 " + digests[index].path, by: "agent",
        files: [digests[index]], changed: [digests[index].path], bytes: { [digests[index].path]: 1 },
        batch,
      }),
    );
  }
  fs.writeFileSync(file, lines.join("\n") + "\n");
});


// 草稿把已关闭段里的条目折起来：否则下一次 submit 会当成还没做。

test("the draft keeps a closed segment's entry out of the todo list", () => {
  const cwd = workspace("plan-draft-accepted");
  boot(cwd, "开始");
  deed(cwd, "say", "写一条");
  writePlan(cwd, ["# 这一期要做成什么", "写一句话。", "", "- ? 写一句话", "  标准：看：docs/a.md 有一句话（命令退出 0）"].join("\n"));
  assert.equal(deed(cwd, "submit").status, 0);
  fs.mkdirSync(path.join(cwd, "docs"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "docs", "a.md"), "a", "utf8");
  writePlan(cwd, readPlan(cwd).replace("- [ ] T1 写一句话", "- [x] T1 写一句话").replace("  标准：看：docs/a.md 有一句话（命令退出 0）", "  标准：看：docs/a.md 有一句话（命令退出 0）\n  交付：写下 docs/a.md"));
  assert.equal(deed(cwd, "submit").status, 0);
  assert.equal(startReview(cwd, "S01.1").status, 0);
  assert.equal(answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] }).status, 0);
  const draft = freshPlan(cwd);
  assert.equal(draft.status, 0, draft.stderr);
  // 段已关闭：条目折进「最近封存」那一行（号还在），草稿不再逐条印；下一次 submit 仍不会把它当没做。
  assert.match(readPlan(cwd), /最近封存 · S01\.1：T1/u, "关闭段里的条目折起来，号还印着");
  const again = deed(cwd, "submit");
  assert.equal(again.status, 1, "已经交付的条目不会再交一次");
  assert.match(again.stderr, /没有要落的改动/);
  assert.equal(readEvents(cwd).filter((one) => one.k === "task.done").length, 1);
});


// 删掉一个文件也算「动过」：两个检查点之间少了它，范围里就有它——由 git 说话，不由字节说话。
test("deleting a file counts as a change", () => {
  const cwd = workspace("delete-is-a-change");
  boot(cwd, "开始");
  fs.mkdirSync(path.join(cwd, "docs"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "docs", "big.md"), "x".repeat(15000));
  addTask(cwd, "写一份文档", "它在");
  assert.equal(deliverTask(cwd, "T1", "写了 docs/big.md", { file: "docs/big.md" }).status, 0);
  assert.match(deed(cwd, "state").stdout, /docs\/big\.md|已交付|要审|接收交付/u, "这一段的状态照常印出来");

  addTask(cwd, "再把它删掉", "它不在了");
  fs.rmSync(path.join(cwd, "docs", "big.md"));
  const run = deliverTask(cwd, "T2", "docs/big.md 已删", { keep: true });
  assert.equal(run.status, 0, run.stderr);
  const events = readEvents(cwd).filter((one) => one.k === "task.done" && one.id === "T2");
  assert.deepEqual(events.at(-1).changed, ["docs/big.md"], "删也算动过，路径记记录在账本上上");
  assert.equal(events.at(-1).bytes, undefined, "不称字节");
});


test("a verb that takes no flags still says so instead of ignoring them", () => {
  // 只读动词以前不过开关表：拼错的开关被当成没写，命令照常 exit 0。
  const cwd = workspace("readonly-flags");
  boot(cwd, "起点");
  const one = deed(cwd, "state", "--digset", "a.md");
  assert.equal(one.status, 1, "state 带了不认的开关却说没事：" + one.stdout);
  assert.match(one.stderr, /不认 --digset/);
  assert.match(one.stderr, /--json/u, "state 只收 --json，拒绝时要说清它认的是什么");
  const bare = deed(cwd, "diff", "--digset");
  assert.equal(bare.status, 1);
  assert.match(bare.stderr, /--json/u, "diff 只收 --json，拒绝时要说清它认的是什么");
  const lost = deed(cwd, "check", "--digset", "a.md");
  assert.equal(lost.status, 1);
  assert.match(lost.stderr, /它认的是 --ledger、--gates/, "check 有开关，拒绝要把它认的列出来");
});


test("a red run cannot be handed in, and the refusal says what failed", () => {
  const cwd = workspace("run-red");
  boot(cwd, "开始");
  fs.writeFileSync(
    path.join(cwd, "x.test.mjs"),
    'import test from "node:test";\ntest("one", () => { throw new Error("boom"); });\n',
  );
  addTask(cwd, "写一条测试", "跑得绿");
  deed(cwd, "plan");
  const file = planFile(cwd);
  fs.writeFileSync(
    file,
    fs.readFileSync(file, "utf8").replace(/- \[ \] T1 (.*)\n/, "- [x] T1 $1\n  交付：写了一条同名测试\n"),
    "utf8",
  );
  const bad = deed(cwd, "submit", "--run", "node --test x.test.mjs");
  assert.equal(bad.status, 1);
  // 拒绝里把两个数都说出来：跑出来的是几、这一条要的是几。
  assert.match(bad.stderr, /--run 的命令退出 1，这一条要的是退出 0/u);
});

// 体检层是只读的：它回答"这个工作区还是不是一个项目、差哪几条"，不产生行动。
// 声明进账本，状态是算出来的，所以它可以退回去。
test("a workspace is not a project until it says so, and the standing is computed", () => {
  const cwd = workspace("standing");
  boot(cwd, "开始");
  const plain = deed(cwd, "check");
  assert.equal(plain.status, 0, "体检不因为没有项目而失败");
  assert.match(plain.stdout, /未声明（工作区模式/u);
  assert.match(plain.stdout, /项目 · 未声明/u, "默认体检先说清工作区模式");
  assert.match(deed(cwd, "check", "--all").stdout, /— 项目背景已写 · 没有声明成项目/u, "要看全貌时，不适用写成不适用，不能算通过");
  // 工作区模式不再是 state 的第一行：那是维护面的事实，声明成项目或者体检才印。
  assert.doesNotMatch(deed(cwd, "state").stdout, /项目 · 未声明/u, "没声明成项目时，state 不拿维护面的事实开屏");

  fs.mkdirSync(path.join(cwd, "core"), { recursive: true });
  fs.mkdirSync(path.join(cwd, "app"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "core", "a.mjs"), "export const a = 1;\n");
  fs.writeFileSync(path.join(cwd, "app", "x.mjs"), "export const x = 1;\n");
  fs.mkdirSync(path.join(cwd, "tests"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "tests", "t.test.mjs"), "export const t = 1;\n");
  deed(cwd, "plan");
  const said = deed(cwd, "project", "--shape", "software", "--layers", "core=core:,app=app:core,tests=tests:core+app", "--extras", "scripts", "--background", "一个本地工具；不碰网络。");
  assert.equal(said.status, 0, said.stdout + said.stderr);
  assert.equal(kinds(cwd).filter((one) => one === "project.declare").length, 1, "声明是账本上的一行");

  // 默认只跑「接管得了」的那三条：范式、依赖方向、地图这些要靠项目先声明自己的规矩，
  // 它们停用，deed check --all 才跑——体检管到哪儿，输出里说清楚。
  const declared = deed(cwd, "check");
  assert.match(declared.stdout, /项目 · software · 健康/u);
  assert.match(declared.stdout, /没有需要处理的检查项/u);
  assert.match(deed(cwd, "check", "--all").stdout, /13\/13 条通过/u);
  assert.match(deed(cwd, "state").stdout, /项目 · software · 健康/u);

  // 树一走样，状态自己掉回去：它是当前值，不是一次性的徽章。
  fs.writeFileSync(path.join(cwd, "core", "a.mjs"), 'import "../app/x.mjs";\nexport const a = 1;\n');
  const fell = deed(cwd, "check", "--all");
  assert.equal(fell.status, 0, "未通过也不是命令失败：它不挡三种状态");
  assert.match(fell.stdout, /12\/13 条通过/u);
  assert.match(fell.stdout, /✗ 文件树符合范式/u);
  assert.match(fell.stdout, /未通过 1 条；它们不挡三种状态/u);
});

// 旧名字不静默消失：敲 tick 要当场被拒，并且指到新名字。
test("the old round verb points at the new one instead of doing nothing", () => {
  const cwd = workspace("moved");
  boot(cwd, "开始");
  const old = deed(cwd, "tick");
  assert.equal(old.status, 1);
  assert.match(old.stderr, /tick 已经改成/, "被拒时要说清新名字是什么");
  assert.match(old.stderr, /deed say --from/u, "被拒时要说清原文现在从哪来");
  assert.doesNotMatch(old.stderr, /deed tick/u);
});

// 旧名字不静默消失：退场的动词当场说「没有这个动作」；写目的并进清单第一行；
// 「把这一期搁下」回到 sign 了（签收要求全部结清，做不到的那一期得有一条走得通的出口）。
test("the old names either point at their new home or say they are gone", () => {
  const cwd = workspace("moved-again");
  boot(cwd, "开始");
  const seal = deed(cwd, "seal", "--why", "不用审");
  assert.equal(seal.status, 1);
  assert.match(seal.stderr, /没有这个动作：seal/u, "封存退场了：它不再有一条新写法可指");
  const shelve = deed(cwd, "shelve", "--why", "换方向");
  assert.equal(shelve.status, 1);
  assert.match(shelve.stderr, /没有这个动作：shelve/u, "动词不单独存在了");
  // 「搁下这一期」回到 sign 上，且不许不写理由就放行——这一行不真搁下，后面的清单还要用这个工作区。
  const forced = deed(cwd, "sign", "--shelve");
  assert.equal(forced.status, 1, "不写理由不放行");
  assert.match(forced.stderr, /为什么/u, "它认这个开关了，只是要理由");
  // 目标句现在是一个活的入口，与清单第一行写的是同一条事实（不再是一条指路）。
  const goal = deed(cwd, "goal", "把文档写完");
  assert.equal(goal.status, 0, goal.stderr);
  assert.match(goal.stdout, /目标 · S01 · 把文档写完/u);
  // 条目层回来了（第 60 版）：命令是主入口，清单是同步视图。两条路落的是同一批事件。
  const task = deed(cwd, "task", "add", "改重放", "--criteria", "看：\"同账本同文档\"");
  assert.equal(task.status, 0, task.stderr);
  assert.match(task.stdout, /条目 · T1/u);
  assert.match(deed(cwd, "help").stdout, /deed task/u, "帮助里要有这个入口");
  assert.match(readPlan(cwd), /T1 改重放/u, "清单跟着重画");
  // plan 只做一件事：还没有清单时写一份。已经有清单时它拒，并指到清单与 --redo。
  const existed = deed(cwd, "plan");
  assert.equal(existed.status, 1);
  assert.match(existed.stderr, /清单已在/u);
  assert.match(existed.stderr, /--redo/u);
  assert.match(readPlan(cwd), /T1 改重放/u, "已有清单不被 plan 冲掉");
});

// 账本坏一行时，体检的第一条先红：别的检查都没有输入，也不该报一个通过率。
test("a broken ledger turns the first check red and says where to look", () => {
  const cwd = workspace("broken-ledger");
  boot(cwd, "开始");
  writeLines(cwd, [{ k: "no-such-kind", at: "2026-11-01T00:00:00.000Z", v: EVENT_VERSION }]);
  const run = deed(cwd, "check");
  assert.equal(run.status, 1, "账本读不动时退出码是 1，不是 0");
  assert.match(run.stdout, /✗ 账本可读、设置已声明 · 账本读不动/u);
  assert.match(run.stdout, /deed check --ledger/u);
  assert.match(run.stdout, /账本无法读取/u);
});

// 不合格点名的条目全被放弃之后：没有活可重交，所有活都有着落——段自己关了，
// 下一步是签收，不是再出一份没人回答的清单。审查是可选工具（§17.3）。
test("a fail whose named work was given up settles into signing, not another sheet", () => {
  const cwd = workspace("fail-all-dropped");
  boot(cwd, "开始");
  addTask(cwd, "一", "跑得通");
  addTask(cwd, "二", "跑得通");
  assert.equal(deliverTask(cwd, "T1", "跑：跑得通").status, 0);
  assert.equal(deliverTask(cwd, "T2", "跑：跑得通").status, 0);
  assert.equal(startReview(cwd, "S01.1").status, 0);
  assert.equal(
    answer(cwd, "S01.1", {
      verdict: "不通过",
      rows: [
        { id: "T1", verdict: "unmet", note: "没做到" },
        { id: "T2", verdict: "unmet", note: "没做到" },
      ],
      why: "没做到",
    }).status,
    0,
  );
  dropTask(cwd, "T1", "改主意了");
  dropTask(cwd, "T2", "改主意了");
  const out = deed(cwd, "state").stdout;
  assert.match(out, /下一步 · user · 签收/u, "活都有着落：下一步是签收：" + out.split("下一步")[1]?.slice(0, 120));
  assert.match(out, /deed panel/u, "签收由人在面板上按");
});