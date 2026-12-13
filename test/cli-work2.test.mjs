import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { createHash } from "node:crypto";
import { workspace } from "./support/lib.mjs";
import { append, readEvents } from "../lib/store.mjs";
import { fold } from "../core/fold.mjs";
import { EVENT_VERSION, validateEvent } from "../core/events/index.mjs";
import { panelRecord, buildNow, watchedFiles } from "../lib/panel.mjs";
import { applyGate } from "../board/gates.mjs";
import { gatesOf } from "../core/policy/gates.mjs";
import { CLI, OFF, deed, later, gate, judgeAll, judgeHere, signHere, judged, kinds, briefs, proof, writeLines, planFile, writePlan, readPlan, freshPlan, addTask, deliverTask, undoDelivery, dropTask, startReview, answer, writeEntry, acceptDir , boot} from "./support/cli.mjs";


test("quotes around what you expect are syntax, not the words themselves", () => {
  const cwd = workspace("quote-want");
  boot(cwd, "开工");
  writePlan(cwd, ["# 这一期要做成什么", "- ? 说一声", '  标准：期望：node --version => "v"'].join("\n"));
  deed(cwd, "submit");
  fs.writeFileSync(path.join(cwd, "a.mjs"), "export const a = 1;\n", "utf8");
  const plan = fs.readFileSync(planFile(cwd), "utf8");
  // 只动这一条条目自己那两行：文件头的说明里也印着一个「标准：」，不带锚点的写法会改到它。
  const ticked = plan.replace(/(- \[ \] T1 说一声\n)(  标准：[^\n]*\n)/u, (all, head, criteria) => head + '  交付：跑了 node --version；期望：node --version => "v"\n' + criteria);
  assert.notEqual(ticked, plan, "这一条要真的被改到");
  fs.writeFileSync(planFile(cwd), ticked.replace("- [ ] T1 说一声", "- [x] T1 说一声"), "utf8");
  const said = deed(cwd, "submit");
  assert.equal(said.status, 0, said.stderr);
});

test("a plan with a line nobody can read lands nothing, and a task cannot vanish", () => {
  const cwd = workspace("plan-bad");
  boot(cwd, "开始");
  deed(cwd, "say", "写一条");
  writePlan(cwd, ["# 这一期要做成什么", "- ? 一条", "  标准：看：有（命令退出 0）", "这不是任何格式"].join("\n"));
  const before = kinds(cwd).length;
  const bad = deed(cwd, "submit");
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /第 4 行看不懂/);
  assert.equal(kinds(cwd).length, before, "整批原子：一行不合格，一个字都不落");

  writePlan(cwd, ["# 这一期要做成什么", "- ? 一条", "  标准：看：有（命令退出 0）"].join("\n"));
  assert.equal(deed(cwd, "submit").status, 0);
  writePlan(
    cwd,
    ["# 这一期要做成什么", "# 什么也没有"].join("\n"),
  );
  const gone = deed(cwd, "submit");
  assert.equal(gone.status, 1);
  assert.match(gone.stderr, /清单里少了 T1/);
});


// 交付那一刻就说清这条能不能被复核：等下一位审查者挑出来，代价是一整轮。
test("a delivery says whether anything can check it, at the moment it lands", () => {
  const cwd = workspace("says-what-can-check-it");
  boot(cwd, "开始");
  deed(cwd, "say", "两样都没有与带一行的");
  fs.mkdirSync(path.join(cwd, "docs"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "docs", "a.md"), "a", "utf8");
  writePlan(cwd, ["# 这一期要做成什么", "- ? 写 a", "  标准：看：docs/a.md 有一句话（命令退出 0）"].join("\n"));
  assert.equal(deed(cwd, "submit").status, 0);
  // 交付过的条目在清单上是重印事实：勾着、那句话与账本一模一样，照旧跳过。
  const kept = ["- [x] T1 写 a", "  标准：看：docs/a.md 有一句话（命令退出 0）", '  交付：这次说的是真的；期望：node -e "console.log(7)" => 7'];
  writePlan(cwd, ["# 这一期要做成什么", ...kept].join("\n"));
  const said = deed(cwd, "submit");
  assert.equal(said.status, 0);
  assert.match(said.stdout, /交付 · T1 · 这次说的是真的；期望：node -e "console\.log\(7\)" => 7 · 可复核/u,
    "带一条当场能跑的现象就算可复核");

  fs.writeFileSync(path.join(cwd, "docs", "b.md"), "b", "utf8");
  writePlan(cwd, ["# 这一期要做成什么", ...kept, "", "- ? 写 b", "  标准：看：docs/b.md 有一句话（命令退出 0）"].join("\n"));
  assert.equal(deed(cwd, "submit").status, 0);
  writePlan(
    cwd,
    ["# 这一期要做成什么", ...kept, "", "- [x] T2 写 b", "  标准：看：docs/b.md 有一句话（命令退出 0）", "  交付：什么也没带"].join("\n"),
  );
  const bare = deed(cwd, "submit");
  assert.equal(bare.status, 0);
  // docs/b.md 是在 T2 立条之前写的：它落在 T2 的基线里，属于「开工前就脏」——
  // 说清这一点，比把它算成 T2 的改动更接近事实（那几行不是这条交付写的）。
  assert.match(bare.stdout, /交付 · T2 · 什么也没带 · 触及的 1 个文件全是开工前就脏的（这条没有自己的改动）/u, "开工前就脏的要单说");
  // 真的一条都没动，才是「只是说法」
  writePlan(cwd, ["# 这一期要做成什么", ...kept, "", "- [x] T2 写 b", "  标准：看：docs/b.md 有一句话（命令退出 0）", "  交付：什么也没带", "", "- ? 写 c", "  标准：看：docs/c.md 有一句话（命令退出 0）"].join("\n"));
  assert.equal(deed(cwd, "submit").status, 0);
  writePlan(cwd, ["# 这一期要做成什么", ...kept, "", "- [x] T2 写 b", "  标准：看：docs/b.md 有一句话（命令退出 0）", "  交付：什么也没带", "", "- [x] T3 写 c", "  标准：看：docs/c.md 有一句话（命令退出 0）", "  交付：一句空话"].join("\n"));
  const empty = deed(cwd, "submit");
  assert.equal(empty.status, 0, empty.stderr);
  assert.match(empty.stdout, /交付 · T3 · 一句空话 · 只是说法/u, "什么都没动、没跑、没有现象：只是说法");
  // 立条之后再动文件，才算这条自己的改动。
  writePlan(cwd, ["# 这一期要做成什么", ...kept, "", "- [x] T3 写 c", "  标准：看：docs/c.md 有一句话（命令退出 0）", "  交付：一句空话", "", "- ? 写 d", "  标准：看：docs/d.md 有一句话（命令退出 0）"].join("\n"));
  assert.equal(deed(cwd, "submit").status, 0);
  fs.writeFileSync(path.join(cwd, "docs", "d.md"), "d", "utf8");
  writePlan(cwd, ["# 这一期要做成什么", ...kept, "", "- [x] T3 写 c", "  标准：看：docs/c.md 有一句话（命令退出 0）", "  交付：一句空话", "", "- [x] T4 写 d", "  标准：看：docs/d.md 有一句话（命令退出 0）", "  交付：写了 d"].join("\n"));
  const moved = deed(cwd, "submit");
  assert.equal(moved.status, 0, moved.stderr);
  assert.match(moved.stdout, /交付 · T4 · 写了 d · 改了 1 个文件（deed diff T4 看逐行）/u, "立条之后动的文件才算这一条改的");
});

// 一条条目的范围不靠自述：写进清单那一刻拍一棵，勾上记账那一刻再拍一棵，
// 两棵之间动过的东西就是它的范围。账本只记 sha 与路径，逐行内容用 deed diff 现取。
test("a task's range is the two checkpoints around it, and deed diff shows the lines", () => {
  const cwd = workspace("two-checkpoints");
  boot(cwd, "开始");
  fs.writeFileSync(path.join(cwd, "a.txt"), "一\n", "utf8");
  writePlan(cwd, ["# 这一期要做成什么", "- ? 写第二行", "  标准：看：a.txt 里有 \"二\""].join("\n"));
  assert.equal(deed(cwd, "submit").status, 0);

  const first = readEvents(cwd).find((one) => one.k === "task.add");
  assert.ok(first.ck && /^[0-9a-f]{40}$/u.test(first.ck.sha), "开工那一刻拍下的检查点记在条目上");

  fs.writeFileSync(path.join(cwd, "a.txt"), "一\n二\n", "utf8");
  writePlan(cwd, ["# 这一期要做成什么", "- [x] T1 写第二行", "  标准：看：a.txt 里有 \"二\"", "  交付：加了第二行"].join("\n"));
  assert.equal(deed(cwd, "submit").status, 0);

  const done = readEvents(cwd).find((one) => one.k === "task.done");
  assert.ok(done.ck && /^[0-9a-f]{40}$/u.test(done.ck.sha), "交付那一刻也拍一棵");
  assert.ok(done.ck.paths.includes("a.txt"), "两棵之间动过的路径落在范围里");
  assert.ok(done.ck.adds >= 1, "增删的行数也数出来");

  const shown = deed(cwd, "diff", "T1");
  assert.equal(shown.status, 0);
  assert.match(shown.stdout, /diff --git/u, "逐行内容从 git 现取");
  assert.match(shown.stdout, /\+二/u, "改动的那一行真的看得到");
});

// 一份清单里三处各自说不通：从前要 submit 三次才知道（改一条、再来一条，实测最长连败 7 次）。
// 现在一次报全，账本仍然一个字都不落；--check 是同一面镜子，不记账也不跑命令。
test("a plan with three bad lines says all three at once, and --check is the same mirror", () => {
  const cwd = workspace("plan-all-at-once");
  boot(cwd, "开始");
  deed(cwd, "say", "三处一起错");
  const bad = [
    "# 这一期要做成什么",
    "- ? 没有标准的一条",
    "",
    "- [x] T999 账本里没有的一条",
    "",
    "- ? 来自没立过的议题",
    "  标准：看：有（命令退出 0）",
    "  来自：I9",
  ].join("\n");
  writePlan(cwd, bad);
  const before = kinds(cwd).length;
  const once = deed(cwd, "submit", "--check");
  assert.equal(once.status, 1);
  assert.match(once.stderr, /清单有 3 处落不下去，账本一个字都没动/);
  assert.match(once.stderr, /1\. 第 2 行：新条目，但没有写一行 标准：/);
  assert.match(once.stderr, /2\. 第 4 行 · T999/);
  assert.match(once.stderr, /3\. 第 6 行：来自：I9/);
  assert.equal(kinds(cwd).length, before, "--check 只看不落");
  const real = deed(cwd, "submit");
  assert.equal(real.status, 1);
  assert.match(real.stderr, /清单有 3 处落不下去/);
  assert.equal(kinds(cwd).length, before, "整批原子：三处说不通，一个字都不落");

  writePlan(cwd, ["# 这一期要做成什么", "- ? 一条", "  标准：看：有（命令退出 0）"].join("\n"));
  const clean = deed(cwd, "submit", "--check");
  assert.equal(clean.status, 0);
  assert.match(clean.stdout, /没有落不下去的地方 · 这一次会落 2 条事件/);
  assert.match(clean.stdout, /  segment\.plan\n  task\.add · T1/);
  assert.equal(kinds(cwd).length, before, "--check 不记账");
});

// 一批 submit 只量了一次工作区差：账本得说清"这几条共用一份差"，
// 而不是让三条一字不差的记录看起来各自记下了各自的东西。

// 一次只做一件事：一批勾两条当场拒，说清先交哪一条，账本一个字不动。
test("one submit takes one delivery, not a batch", () => {
  const cwd = workspace("one-at-a-time");
  boot(cwd, "开始");
  deed(cwd, "say", "一次交两条");
  fs.mkdirSync(path.join(cwd, "docs"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "docs", "a.md"), "a", "utf8");
  writePlan(
    cwd,
    ["# 这一期要做成什么", "把两份说明写完。", "", "- ? 写 a", "  标准：看：docs/a.md 有一句话（命令退出 0）", "", "- ? 写 b", "  标准：看：docs/b.md 有一句话（命令退出 0）"].join("\n"),
  );
  assert.equal(deed(cwd, "submit").status, 0);
  fs.writeFileSync(path.join(cwd, "docs", "b.md"), "b", "utf8");
  writePlan(
    cwd,
    readPlan(cwd)
      .replace("- [ ] T1 写 a", "- [x] T1 写 a")
      .replace("  标准：看：docs/a.md 有一句话（命令退出 0）", "  标准：看：docs/a.md 有一句话（命令退出 0）\n  交付：写下 docs/a.md")
      .replace("- [ ] T2 写 b", "- [x] T2 写 b")
      .replace("  标准：看：docs/b.md 有一句话（命令退出 0）", "  标准：看：docs/b.md 有一句话（命令退出 0）\n  交付：写下 docs/b.md"),
  );
  const before = readEvents(cwd).length;
  const refused = deed(cwd, "submit");
  assert.equal(refused.status, 1, "一次勾两条整批拒");
  assert.match(refused.stderr, /一次只交一条/u);
  assert.match(refused.stderr, /先交此刻在做的那一条/u);
  assert.equal(readEvents(cwd).length, before, "被拒的批一个字都不落");

  // 分两次：一次一条，各落各的，不再有批号
  writePlan(
    cwd,
    readPlan(cwd)
      .replace("- [x] T2 写 b", "- [ ] T2 写 b")
      .replace("  标准：看：docs/b.md 有一句话（命令退出 0）\n  交付：写下 docs/b.md", "  标准：看：docs/b.md 有一句话（命令退出 0）"),
  );
  assert.equal(deed(cwd, "submit").status, 0);
  // 做下一条：又动了一次那份文件，再勾
  fs.writeFileSync(path.join(cwd, "docs", "b.md"), "b2", "utf8");
  writePlan(
    cwd,
    readPlan(cwd)
      .replace("- [ ] T2 写 b", "- [x] T2 写 b")
      .replace("  标准：看：docs/b.md 有一句话（命令退出 0）", "  标准：看：docs/b.md 有一句话（命令退出 0）\n  交付：写下 docs/b.md，改成了 b2"),
  );
  assert.equal(deed(cwd, "submit").status, 0);
  const dones = readEvents(cwd).filter((one) => one.k === "task.done");
  assert.equal(dones.length, 2, "两条都交上了");
  assert.equal(dones[0].batch ?? null, null, "单条交付不写批号");
  assert.equal(dones[1].batch ?? null, null);
});


// 一次 submit 不能既新增又交付同一条：条目得在交付之前记账。

test("an entry that is new cannot be ticked in the same submit", () => {
  const cwd = workspace("plan-newtick");
  boot(cwd, "开始");
  deed(cwd, "say", "写一条");
  writePlan(cwd, ["# 这一期要做成什么", "写一句话。", "", "- [x] ? 写一句话", "  标准：看：docs/a.md 有一句话（命令退出 0）", "  交付：写了"].join("\n"));
  const landed = deed(cwd, "submit");
  assert.equal(landed.status, 1);
  assert.match(landed.stderr, /一次 submit 不能既新增又交付/);
  assert.equal(kinds(cwd).filter((one) => one.startsWith("task.")).length, 0, "整批不记账");
});

// 一个字节都没动的交付照样落得下去：范围由检查点量出来，0 也是量出来的一个数。
// 从前这条被当成「空话」拒掉——现在它只是一条「这条活没改任何文件」的事实。
test("a delivery that changed nothing is still a delivery, and its range says zero", () => {
  const cwd = workspace("empty-delivery");
  boot(cwd, "开始");
  deed(cwd, "say", "写一份说明");
  writePlan(cwd, ["# 这一期要做成什么", "把说明写完。", "", "- ? 写一份说明", '  标准：看：docs/a.md 里有 "一"'].join("\n"));
  assert.equal(deed(cwd, "submit").status, 0, "新条目先记账");
  writePlan(
    cwd,
    ["# 这一期要做成什么", "把说明写完。", "", "- [x] T1 写一份说明", '  标准：看：docs/a.md 里有 "一"', "  交付：把文档写完了（工作区里没动代码）"].join("\n"),
  );
  const said = deed(cwd, "submit");
  assert.equal(said.status, 0, "没动文件不是空话，是范围里 0 个文件");
  const done = readEvents(cwd).find((one) => one.k === "task.done");
  assert.ok(done.ck && /^[0-9a-f]{40}$/u.test(done.ck.sha), "交付照样落下它的终点检查点");
});

test("removing a file in a submit counts as a change", () => {
  const cwd = workspace("delete-is-not-small-submit");
  boot(cwd, "开始");
  fs.mkdirSync(path.join(cwd, "docs"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "docs", "big.md"), "x".repeat(15000));
  addTask(cwd, "写一份一万五的文档", "它在", "--files", "docs/big.md");
  const plan = planFile(cwd);
  freshPlan(cwd);
  fs.writeFileSync(plan, ["# 这一期要做成什么", "写一份，再删掉。", "", "- [x] T1 写一份一万五的文档", "  标准：看：它在（命令退出 0）", "  交付：写了 docs/big.md"].join("\n") + "\n");
  assert.equal(deed(cwd, "submit").status, 0);
  assert.match(deed(cwd, "state").stdout, /已交付|接收交付/u, "段的状态照常印出来：路径声明不再决定要不要审");

  addTask(cwd, "再把它删掉", "它不在了", "--files", "docs/big.md");
  fs.rmSync(path.join(cwd, "docs", "big.md"));
  freshPlan(cwd);
  fs.writeFileSync(plan, ["# 这一期要做成什么", "写一份，再删掉。", "", "- [x] T1 写一份一万五的文档", "  标准：看：它在（命令退出 0）", "  交付：写了 docs/big.md", "", "- [x] T2 再把它删掉", "  标准：看：它不在了（命令退出 0）", "  交付：docs/big.md 已删"].join("\n") + "\n");
  const run = deed(cwd, "submit");
  assert.equal(run.status, 0, run.stderr);
  const done = readEvents(cwd).filter((one) => one.k === "task.done" && one.id === "T2").at(-1);
  assert.deepEqual(done.changed, ["docs/big.md"], "删也算动过，路径记记录在账本上上");
  assert.equal(done.bytes, undefined, "不称字节");
  assert.match(deed(cwd, "state").stdout, /已交付|接收交付|已关闭/u, "删掉一个文件也算这一段动过它，状态照常印");
});


test("an entry still to be done is carried to the next segment from the plan", () => {
  const cwd = workspace("carry-plan");
  boot(cwd, "开始");
  addTask(cwd, "先做这一件", "能跑", "--files", "proof.txt");
  // 第二条先立、第一条后交付：两条都在同一段里，交付之后这一段还因为 T2 没做着落而开着。
  addTask(cwd, "下一段再做", "也做完");
  deliverTask(cwd, "T1", "跑了 1/1");
  const plan = planFile(cwd);
  freshPlan(cwd);
  // 改到下一段要有落脚的地方：清单里那一段先排出来，条目才挪得过去。
  fs.writeFileSync(
    plan,
    fs.readFileSync(plan, "utf8").replace(/  标准：看：也做完（命令退出 0）\n/u, "  标准：看：也做完（命令退出 0）\n  改到下一段：这一段已经送审，下一段接着做\n").trimEnd() +
      "\n\n## 段\n- ? 下一段的一条\n  标准：看：也做完（命令退出 0）\n",
  );
  const run = deed(cwd, "submit");
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /改到下一段 · T2 · S01\.2/);
  const session = fold(readEvents(cwd)).sessions[0];
  assert.equal(session.segments.length, 2, "改到下一段落进清单排好的那一段");
  assert.equal(session.tasks.find((one) => one.id === "T2").segment, "S01.2");

  // 交付过的条目改不了段：那等于把一条交付换个段说话，账本里没有这件事的位置。
  // 这一条要按清单自己画出来的形状写——交过的条目画的是 [x] + 交付：，
  // 按勾判会让这一行被当成"没有要落的改动"吞掉，用户只得到一句和 改到下一段： 无关的话。
  freshPlan(cwd);
  const drawn = fs.readFileSync(plan, "utf8");
  assert.match(drawn, /最近封存 · S01\.1：T1/u, "T2 挪走之后这一段只剩交过的活：折成最近封存那一行（号还在）");
  // 折起来的条目写回来再试：说清交过的条目不能改段。
  writeEntry(cwd, "T1", { box: "x" });
  // 补出来的那一行在文件末尾、没有结尾换行：注记直接追加在它下面。
  fs.appendFileSync(plan, "\n  改到下一段：换个段\n", "utf8");
  const refused = deed(cwd, "submit");
  assert.equal(refused.status, 1, "写了 改到下一段： 却 exit 0，等于静默吞掉");
  assert.match(refused.stderr, /已经交过（done）/u);
  assert.doesNotMatch(refused.stderr, /没有要落的改动/u);
});


test("the counts in a delivery are taken by running the command, not copied", () => {
  const cwd = workspace("run-counts");
  boot(cwd, "开始");
  fs.writeFileSync(
    path.join(cwd, "x.test.mjs"),
    'import test from "node:test";\ntest("one", () => {});\ntest("two", () => {});\n',
  );
  addTask(cwd, "写两条测试", "期望：node --test x.test.mjs => 2/2");
  deed(cwd, "plan");
  const file = planFile(cwd);
  const first = fs.readFileSync(file, "utf8").replace(/- \[ \] T1 (.*)\n/, "- [x] T1 $1\n  交付：写了 x.test.mjs，报 2/2 通过\n");
  fs.writeFileSync(file, first, "utf8");
  const good = deed(cwd, "submit", "--run", "node --test x.test.mjs");
  assert.equal(good.status, 0, good.stderr);
  const done = readEvents(cwd).find((one) => one.k === "task.done");
  // 数在账本里，是从那条命令的输出读出来的，不是从交付那句话里抄的
  assert.deepEqual(
    { tests: done.run.tests, pass: done.run.pass, fail: done.run.fail },
    { tests: 2, pass: 2, fail: 0 },
    "run 这一格要记下命令自己报的条数",
  );
  assert.equal(done.run.exit, 0);
  assert.equal(done.run.command, "node --test x.test.mjs");

  // 清单里早交过的那条还带着当时的数：再接一条新活，--run 只核这一次真交的那条
  addTask(cwd, "再写一条", "也是 2/2");
  fs.writeFileSync(path.join(cwd, "note.txt"), "这次真动了一下\n");
  freshPlan(cwd);
  fs.writeFileSync(
    file,
    fs.readFileSync(file, "utf8").replace(/- \[ \] T2 (.*)\n/, "- [x] T2 $1\n  交付：也报 2/2 通过\n"),
    "utf8",
  );
  const again = deed(cwd, "submit", "--run", "node --test x.test.mjs");
  assert.equal(again.status, 0, again.stderr);
});


test("a delivery whose numbers disagree with the run is refused before anything lands", () => {
  const cwd = workspace("run-lie");
  boot(cwd, "开始");
  fs.writeFileSync(
    path.join(cwd, "x.test.mjs"),
    'import test from "node:test";\ntest("one", () => {});\ntest("two", () => {});\n',
  );
  addTask(cwd, "写两条测试", "期望：node --test x.test.mjs => 2/2");
  deed(cwd, "plan");
  const file = planFile(cwd);
  const before = readEvents(cwd).length;
  fs.writeFileSync(
    file,
    fs.readFileSync(file, "utf8").replace(/- \[ \] T1 (.*)\n/, "- [x] T1 $1\n  交付：写了 x.test.mjs，报 1/2 通过\n"),
    "utf8",
  );
  const bad = deed(cwd, "submit", "--run", "node --test x.test.mjs");
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /T1 的记录写着 1\/2，--run 采到的是 2\/2/);
  assert.equal(readEvents(cwd).length, before, "整批拒：一条也不落");
  // 抄上一轮的「3/3」也一样落不下来：分母对不上，等于这条记录里根本没有这个数
  fs.writeFileSync(
    file,
    fs
      .readFileSync(file, "utf8")
      .replace(/- \[x\] T1 ([^\n]*)\n  交付：[^\n]*\n/, "- [x] T1 $1\n  交付：写了 x.test.mjs，报 3/3 通过\n"),
    "utf8",
  );
  const stale = deed(cwd, "submit", "--run", "node --test x.test.mjs");
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /T1 的记录里没有一处写着 --run 跑出来的 2\/2/);
  assert.equal(readEvents(cwd).length, before, "整批拒：一条也不落");
});


test("a delivery that says what it will show has to show it when the ledger is written", () => {
  const cwd = workspace("run-expect");
  boot(cwd, "开始");
  fs.writeFileSync(path.join(cwd, "say.mjs"), 'console.log("hi");\n');
  addTask(cwd, "写一句话", "期望：node say.mjs => \"hi\"（印出这两个字母）");
  deed(cwd, "plan");
  const file = planFile(cwd);
  const base = fs.readFileSync(file, "utf8").replace(/- \[ \] T1 (.*)\n/, "- [x] T1 $1\n  交付：说 hi 就印 hi；期望：node say.mjs => hi\n");
  fs.writeFileSync(file, base, "utf8");
  const good = deed(cwd, "submit");
  assert.equal(good.status, 0, good.stderr);
  // 成立的那条留下了凭据：账本记下命令与它必须印出的那段话，清单上也看得到
  const first = readEvents(cwd).find((one) => one.k === "task.done");
  assert.deepEqual(first.expects, [{ command: "node say.mjs", want: "hi" }]);
  startReview(cwd, "S01.1");
  const brief = fs
    .readdirSync(acceptDir(cwd))
    .filter((one) => !one.endsWith("-reviewer.md"))
    .map((one) => fs.readFileSync(path.join(acceptDir(cwd), one), "utf8"))
    .at(-1);
  assert.match(brief, /核过 node say\.mjs => hi/);
  assert.doesNotMatch(brief, /交付†：/);

  // 说得出现象却跑不出来：记账前就拒
  // 这一段已经在审：新的一条开下一段（在审的段不收新条目），这与真实用法一致。
  freshPlan(cwd);
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/\s*$/u, "") + "\n\n## 段\n- ? 再写一句\n  标准：看：印 bye（命令退出 0）\n", "utf8");
  assert.equal(deed(cwd, "submit").status, 0, "新的一条开到下一段");
  freshPlan(cwd);
  const next = fs
    .readFileSync(file, "utf8")
    .replace(/- \[ \] (T\d+) (.*)\n/, "- [x] $1 $2\n  交付：说 bye 就印 bye；期望：node say.mjs => bye\n");
  fs.writeFileSync(file, next, "utf8");
  const bad = deed(cwd, "submit");
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /的期望没跑出来：命令「node say.mjs」要看到「bye」/);

});

// 放弃错了只有新开一条，账本里的错口径就永远挂着；撤回一条放弃是一条新事实，
// 撤回来它就回到未做，同一批再勾上就是重新交付。
test("a drop can be taken back in the plan, and then the entry can be delivered again", () => {
  const cwd = workspace("plan-undrop");
  boot(cwd, "开始");
  deed(cwd, "say", "写一份说明");
  fs.mkdirSync(path.join(cwd, "docs"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "docs", "a.md"), "a", "utf8");
  writePlan(cwd, ["# 这一期要做成什么", "- ? 写一份说明", "  标准：看：docs/a.md 有一句话（命令退出 0）"].join("\n"));
  assert.equal(deed(cwd, "submit").status, 0);

  writePlan(cwd, readPlan(cwd).replace("- [ ] T1 写一份说明", "- [~] T1 写一份说明").replace("  标准：看：docs/a.md 有一句话（命令退出 0）", "  标准：看：docs/a.md 有一句话（命令退出 0）\n  理由：过时的活"));
  assert.equal(deed(cwd, "submit").status, 0);

  // 撤回来却没写理由：账本里会留下一条谁也读不出原因的事实，先拒。
  // 放弃过的条目也被折起来了：写回来时不带理由，账本里就少一条能读的原因。
  writeEntry(cwd, "T1", { box: " " });
  const bare = deed(cwd, "submit");
  assert.equal(bare.status, 1);
  assert.match(bare.stderr, /已经放弃过：要撤回来接着做，把它写回 - \[ \] 并在下面写一条 理由：/u);

  writeEntry(cwd, "T1", { box: " ", why: "其实还得做" });
  const back = deed(cwd, "submit");
  assert.equal(back.status, 0, back.stderr);
  assert.match(back.stdout, /撤回放弃 · T1 · 其实还得做/u);

  const shown = deed(cwd, "state");
  assert.match(shown.stdout, /○ T1 写一份说明（撤回过放弃）/u);

  writePlan(
    cwd,
    readPlan(cwd)
      .replace(/^- \[ \] T1 .*$/mu, "- [x] T1 写一份说明")
      .replace("  标准：看：docs/a.md 有一句话（命令退出 0）", "  标准：看：docs/a.md 有一句话（命令退出 0）\n  交付：写了 docs/a.md"),
  );
  const again = deed(cwd, "submit");
  assert.equal(again.status, 0, again.stderr);
  assert.match(again.stdout, /交付 · T1 · 写了 docs\/a.md/u);
  assert.deepEqual(
    kinds(cwd).filter((one) => one.startsWith("task.")),
    ["task.add", "task.drop", "task.undo", "task.done"],
    "撤回来之后再交一次，账本里是两个事实、不是改写",
  );
});


// 顺序只有一个来源：条目在清单里的位置。把它上下挪一下，再 submit，账本落一条 task.order，
// state、deed plan --print 与面板印出来的次序跟着变——不按条目编号排。
test("the order of the rows is the order the work happens in", () => {
  const cwd = workspace("plan-order");
  boot(cwd, "开始");
  deed(cwd, "say", "排活");
  const first = ["- ? 先做的事", "  标准：看：做第一件（命令退出 0）", "- ? 后做的事", "  标准：看：做第二件（命令退出 0）"];
  writePlan(cwd, ["# 这一期要做成什么", "排活。", "", ...first].join("\n"));
  const added = deed(cwd, "submit");
  assert.equal(added.status, 0, added.stderr);
  assert.match(added.stdout, /下一步 · agent · 交付：T1 · 先做的事/u, "下一步挑清单上头一条");

  // 草稿就是盘上那份文件：submit 记账之后按账本重画过，读它等于看命令印的那一份。
  const draft = readPlan(cwd);
  assert.match(draft, /- \[ \] T1 先做的事/u);
  assert.ok(draft.indexOf("- [ ] T1 先做的事") < draft.indexOf("- [ ] T2 后做的事"), "草稿按账本里的位置印，不按编号印");

  // 把两条换个位置：账本一个字不动（顺序是清单的事），下一步跟着清单走。
  // 草稿按状态分组印，所以不能拿「两条挨着」去换——按条目整块挪。
  const now = readPlan(cwd);
  const blockOf = (id) => {
    const lines = now.split("\n");
    const at = lines.findIndex((one) => one.includes(" " + id + " "));
    assert.notEqual(at, -1, "草稿里要有 " + id);
    const taken = [lines[at]];
    let k = at + 1;
    while (k < lines.length && /^  /.test(lines[k])) taken.push(lines[k++]);
    return { at, length: k - at, text: taken.join("\n") };
  };
  const one = blockOf("T1");
  const two = blockOf("T2");
  assert.ok(one.at < two.at, "T1 在 T2 前面");
  const lines = now.split("\n");
  const twoText = two.text;
  lines.splice(two.at, two.length);
  lines.splice(one.at, one.length, twoText);
  lines.splice(one.at + 2, 0, one.text);
  writePlan(cwd, lines.join("\n"));
  const reordered = deed(cwd, "submit");
  assert.equal(reordered.status, 1, "只挪了行：账本无可记");
  assert.match(reordered.stderr, /没有要落的改动/);
  assert.equal(kinds(cwd).filter((one) => one === "task.order").length, 0, "换位置不是一次改动");
  const after = deed(cwd, "state");
  assert.ok(
    after.stdout.indexOf("T1 先做的事") < after.stdout.indexOf("T2 后做的事"),
    "state 按编号印：顺序不在账本里，它没有别的依据",
  );
  const step = deed(cwd, "state");
  assert.match(step.stdout, /下一步 · agent · 交付：T1 · 先做的事/u, "下一步按编号挑，不按文件里挪过的位置");
});


// 清单里的每一节就是一个段：空标题的节 submit 领号，成为排好的下一段；
// 只有接收交付的那一段能交付，前一段判过它才轮到。
test("the plan can line up several segments, and only the first takes work", () => {
  const cwd = workspace("segments-queued");
  boot(cwd, "开始");
  const plan = planFile(cwd);
  fs.writeFileSync(
    plan,
    [
      "# 这一期要做成什么",
      "把两批活分开排。",
      "",
      "## 段",
      "- ? 先做这一条",
      "  标准：看：在账本里（命令退出 0）",
      "",
      "## 段",
      "- ? 下一段的一条",
      "  标准：看：等轮到再做（命令退出 0）",
      "",
    ].join("\n"),
  );
  const first = deed(cwd, "submit");
  assert.equal(first.status, 0, first.stdout + first.stderr);
  const doc = fold(readEvents(cwd));
  const one = doc.sessions[0];
  assert.equal(one.segments.length, 2, "空标题的那一节领了一个新段");
  assert.equal(one.segments[1].id, "S01.2");
  assert.equal(one.tasks.find((t) => t.title === "先做这一条").segment, "S01.1");
  assert.equal(one.tasks.find((t) => t.title === "下一段的一条").segment, "S01.2", "条目不挤进当前那段");
  assert.equal(kinds(cwd).filter((k) => k === "segment.plan").length, 2, "两节都是账本上写下的行");

  // 排好的那一段此刻不接收交付：交付与送审都被拒，理由指得出现在接收交付的是哪一段。
  fs.writeFileSync(path.join(cwd, "proof.txt"), "p\n");
  const queued = deliverTask(cwd, "T2", "试试看");
  assert.equal(queued.status, 1, "还没轮到的那一段不能交付");
  assert.match(queued.stderr, /S01\.2 排队中：现在接收交付的是 S01\.1/u, "交付被拒时念的是同一句（policy/gate/queued）");
  const early = startReview(cwd, "S01.2");
  assert.equal(early.status, 1);
  assert.match(early.stderr, /排队中/u);

  // 第一段交付、审过、判过之后，第二段才接过活。
  assert.equal(deliverTask(cwd, "T1", "做完了").status, 0);
  assert.equal(startReview(cwd, "S01.1").status, 0);
  assert.equal(answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] }).status, 0);
  // 交付就是有着落：段自己关了，S01.2 接过活（判决那一行退场了）。
  assert.match(deed(cwd, "state").stdout, /S01\.2/);
  assert.equal(deliverTask(cwd, "T2", "轮到它了").status, 0);
});

// 草稿自己印的占位节要能用：照它写的「## 下一段（…）」底下加一条，submit 就该开一段，
// 不能回「账本里没有这个段名」——那种话读的人只能猜是自己写错了。
test("the draft's own next-section heading takes a new item", () => {
  const cwd = workspace("draft-placeholder");
  boot(cwd, "开始");
  assert.equal(deed(cwd, "plan").status, 0);
  const file = planFile(cwd);
  const text = fs.readFileSync(file, "utf8");
  assert.match(text, /^## （/mu, "新工作区的草稿带着这一节");
  fs.writeFileSync(file, text.replace(/\s*$/u, "") + "\n" + "- ? 照草稿写的第一条\n  标准：看：在账本里（命令退出 0）\n", "utf8");
  const out = deed(cwd, "submit");
  assert.equal(out.status, 0, out.stdout + out.stderr);
  const doc = fold(readEvents(cwd));
  const one = doc.sessions[0];
  assert.equal(one.segments.length, 1, "照草稿写的那一条落在新开的一段里");
  assert.equal(one.tasks[0].segment, one.segments[0].id);
});

// 冻结管的是"已发出的那份清单里列的条目"，不是这一段的门：新加的活照收。
// 但段在交付之后已经由活算清、关上了（§17.3），所以新的一条落进下一段，不换掉审查者已发出的清单。
test("a segment waiting for its verdict still takes new entries, in the next segment", () => {
  const cwd = workspace("frozen-takes-items");
  boot(cwd, "开始");
  addTask(cwd, "先交的这一条", "跑得通");
  assert.equal(deliverTask(cwd, "T1", "跑：跑得通").status, 0);
  assert.equal(startReview(cwd, "S01.1").status, 0, "清单发出去了，这一段在审");

  const file = planFile(cwd);
  const lines = fs.readFileSync(file, "utf8").replace(/\s*$/u, "").split("\n");
  lines.push("", "- ? 在审时加的一条", "  标准：看：跑得通（命令退出 0）");
  fs.writeFileSync(file, lines.join("\n") + "\n", "utf8");
  const landed = deed(cwd, "submit");
  assert.equal(landed.status, 0, landed.stdout + landed.stderr);
  const doc = fold(readEvents(cwd));
  const added = doc.sessions[0].tasks.find((t) => t.title === "在审时加的一条");
  assert.equal(added.segment, "S01.2", "段已经关了：新的一条落进下一段，不换掉审查者已发出的清单");
});

// 标准不是想改就改：只有它引用的命令与开关今天已经不在命令面上（照它敲只会撞上
// 「不认这个开关」）时才收，且要写清为什么。其余时候照旧拒。
test("a criteria that still names live commands is not rewritten through the plan", () => {
  const cwd = workspace("criteria-stale-only");
  boot(cwd, "开始");
  addTask(cwd, "看直接", "deed state 印得出下一步");
  const file = planFile(cwd);
  // 手上的命令都还在：标准不能改。
  const live = fs.readFileSync(file, "utf8").replace(/标准：看：.*（命令退出 0）\n/u, "标准：看：说成一句话就落一行（命令退出 0）\n  理由：想换个说法\n");
  fs.writeFileSync(file, live, "utf8");
  const refused = deed(cwd, "submit");
  assert.equal(refused.status, 1, "命令都还在，标准不能改");
  assert.match(refused.stderr, /今天都还在/u);

  // 标准写的是已经删掉的命令：可以改正，但要说清为什么。
  addTask(cwd, "另一条", "deed ask answer A1 --decision 说定了");
  // 把那条引用了已删命令的标准换成一句普通的（照着账本里那句话逐字换，不做部分匹配）。
  const staleFile = fs
    .readFileSync(file, "utf8")
    .split("看：deed ask answer A1 --decision 说定了（命令退出 0）")
    .join("看：说成一句话就落一行（命令退出 0）");
  fs.writeFileSync(file, staleFile, "utf8");
  const noWhy = deed(cwd, "submit");
  assert.equal(noWhy.status, 1, "改了标准却没有理由");
  assert.match(noWhy.stderr, /理由/u);

  fs.writeFileSync(file, staleFile.replace("标准：看：说成一句话就落一行（命令退出 0）\n", "标准：看：说成一句话就落一行（命令退出 0）\n  理由：ask 已经删了\n"), "utf8");
  const accepted = deed(cwd, "submit");
  assert.equal(accepted.status, 0, accepted.stdout + accepted.stderr);
  assert.match(accepted.stdout, /改正标准 · T2/u);
  const doc = fold(readEvents(cwd));
  assert.equal(doc.sessions[0].tasks.find((one) => one.id === "T2").criteria, "看：说成一句话就落一行（命令退出 0）");
});

// 一条当场跑得出来的期望仍然有用：它记下「这条活跑过什么」，但它不再是交付的通行证——
// 通行证是检查点。两种都收，账本分开记。
test("a delivery may carry a command, and the command is recorded as it ran", () => {
  const cwd = workspace("deliver-by-proof");
  boot(cwd, "开始");
  addTask(cwd, "看直接", "印得出 hi");
  const file = planFile(cwd);
  const proved = fs
    .readFileSync(file, "utf8")
    .replace(/- \[ \] T1 (.+)\n/u, '- [x] T1 $1\n  交付：看直接的输出；期望：node -e "console.log(12345)" => 12345\n');
  fs.writeFileSync(file, proved, "utf8");
  const accepted = deed(cwd, "submit");
  assert.equal(accepted.status, 0, accepted.stdout + accepted.stderr);
  const first = readEvents(cwd).find((one) => one.k === "task.done");
  assert.deepEqual(first.expects, [{ command: 'node -e "console.log(12345)"', want: "12345" }], "跑过什么、看到什么，都在账本里");
  assert.ok(first.ck && /^[0-9a-f]{40}$/u.test(first.ck.sha), "范围还是检查点量的");
});

// 清单是账本画出来的：结论一落，打回的条目在文件里也要回到未做。
// 不然下一个读的人看到的是「已经交了」，而账本说它还要做。
test("a verdict redraws the draft so a reworked entry is no longer ticked", () => {
  const cwd = workspace("redraw-after-fail");
  boot(cwd, "开始");
  addTask(cwd, "一件事", "跑得通");
  assert.equal(deliverTask(cwd, "T1", "跑：跑得通").status, 0);
  assert.match(readPlan(cwd), /最近封存 · S01\.1：T1/u, "交付之后活都有着落，段关上，条目折进最近封存那一行");
  assert.equal(startReview(cwd, "S01.1").status, 0);
  assert.equal(
    answer(cwd, "S01.1", {
      verdict: "不通过",
      rows: [{ id: "T1", verdict: "unmet", note: "没做到" }],
      why: "没做到",
    }).status,
    0,
  );
  assert.match(readPlan(cwd), /- \[ \] T1 /u, "打回之后文件里也回到未做");
});

// 一段放多少条由写清单的人定：那道 20 条的上限撤了（这个账本里它一次也没生效过——
// 段最大到 79 条）。仍要能「另起一节」开新的一段，那是清单排版，不是闸。
test("a segment takes as many entries as the plan puts in it", () => {
  const cwd = workspace("segment-cap");
  boot(cwd, "开始");
  const body = ["# x", "", "## 段"];
  for (let n = 1; n <= 20; n += 1) body.push("- ? 第 " + n + " 条", "  标准：看：跑得通（命令退出 0）");
  fs.writeFileSync(planFile(cwd), body.join("\n") + "\n", "utf8");
  assert.equal(deed(cwd, "submit").status, 0, "二十条一次写进去");

  const withOver = fs.readFileSync(planFile(cwd), "utf8").replace(/\s*$/u, "") +
    "\n- ? 第二十一条\n  标准：看：跑得通（命令退出 0）\n";
  fs.writeFileSync(planFile(cwd), withOver, "utf8");
  assert.equal(deed(cwd, "submit").status, 0, "第二十一条照样收在同一段");

  const more = fs.readFileSync(planFile(cwd), "utf8").replace(/\s*$/u, "") +
    "\n\n## 段\n- ? 另起一节的这一条\n  标准：看：跑得通（命令退出 0）\n";
  fs.writeFileSync(planFile(cwd), more, "utf8");
  assert.equal(deed(cwd, "submit").status, 0, "另起一节就开新的一段");
  const doc = fold(readEvents(cwd));
  assert.equal(doc.sessions[0].segments.length, 2, "第二节开了第二段");
});

// 交付记下的路径在记账那一刻就是 0 字节的空壳：说出来，并且不以 0 退出。
test("a delivery that points at an empty file lands but says so and exits nonzero", () => {
  const cwd = workspace("empty-delivery");
  boot(cwd, "开始");
  fs.writeFileSync(planFile(cwd), "# x\n\n## 段\n- ? 让它成立\n  标准：看：跑得通（命令退出 0）\n", "utf8");
  assert.equal(deed(cwd, "submit").status, 0, "先落一条");
  const first = readEvents(cwd).length;
  fs.writeFileSync(path.join(cwd, "hollow.mjs"), "", "utf8");
  const now = readPlan(cwd).replace("- [ ] T1 让它成立", "- [x] T1 让它成立");
  fs.writeFileSync(
    planFile(cwd),
    now.replace(/\s*$/u, "") + "\n  交付：写了 hollow.mjs\n",
    "utf8",
  );
  const landed = deed(cwd, "submit");
  assert.equal(landed.status, 1, "对不上就不算数");
  assert.match(landed.stdout, /0 字节/u);
  assert.match(landed.stdout, /记账后核对/u);
  const rows = readEvents(cwd);
  assert.ok(rows.slice(first).some((one) => one.k === "task.done"), "记还是记上了：它说的是这条记录指不到东西");
});

const createHashOf = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);

// 那条核对能直接被驱动：记下 a.mjs 是 10 字节，盘上已经换成另一份；空壳；已经不在。
test("the landed check reports a file that changed, emptied, or vanished", async () => {
  const { checkLanded } = await import("../lib/landed.mjs");
  const cwd = workspace("landed-check");
  fs.writeFileSync(path.join(cwd, "a.md"), "0123456789", "utf8");
  const sha = (text) => createHashOf(text);
  const row = (bytes, text) => ({ k: "task.done", files: [{ path: "a.md" }], bytes, sha: text === undefined ? {} : { "a.md": sha(text) } });
  assert.deepEqual(checkLanded(cwd, [row({ "a.md": 10 }, "0123456789")]), [], "盘上就是称过的那一份");
  // 同尺寸换内容：字节数一样，指纹不一样——这才叫"指得到当时那份内容"。
  assert.match(checkLanded(cwd, [row({ "a.md": 10 }, "ABCDEFGHIJ")])[0], /尺寸一样，内容不同/u);
  assert.deepEqual(checkLanded(cwd, [row({ "a.md": 10 })]), [], "没有指纹的老行只比大小");
  assert.match(checkLanded(cwd, [row({ "a.md": 4 })])[0], /换成另一份/u);
  fs.writeFileSync(path.join(cwd, "a.md"), "", "utf8");
  assert.match(checkLanded(cwd, [row({ "a.md": 0 })])[0], /0 字节/u);
  fs.rmSync(path.join(cwd, "a.md"));
  assert.match(checkLanded(cwd, [row({ "a.md": 10 })])[0], /不在盘上/u);
  assert.deepEqual(checkLanded(cwd, [{ k: "task.done", files: [], bytes: {} }]), [], "靠 期望 自证的交付没有文件可指");
});

// 冻结管的是"已发出的那份清单里列的条目"，不是"这一段的门"：新加的活进下一份清单。
test("a segment in review still takes new entries, but not new deliveries of listed ones", () => {
  const cwd = workspace("frozen-takes-entries");
  boot(cwd, "开始");
  fs.writeFileSync(planFile(cwd), "# x\n\n## 段\n- ? 做一\n  标准：看：跑得通（命令退出 0）\n", "utf8");
  assert.equal(deed(cwd, "submit").status, 0);
  fs.writeFileSync(path.join(cwd, "a.md"), "x\n", "utf8");
  const plan = fs.readFileSync(planFile(cwd), "utf8").replace("- [ ] T1 做一", "- [x] T1 做一");
  fs.writeFileSync(planFile(cwd), plan.replace(/\s*$/u, "") + "\n  交付：写了 a.md\n", "utf8");
  assert.equal(deed(cwd, "submit").status, 0);
  assert.equal(startReview(cwd, "S01.1").status, 0, "清单发出去");

  // 清单已发出时：新的一条照样收（它进下一份清单）。
  const withNew = fs.readFileSync(planFile(cwd), "utf8") + "\n- ? 临时加一条\n  标准：看：也跑得通（命令退出 0）\n";
  fs.writeFileSync(planFile(cwd), withNew, "utf8");
  const added = deed(cwd, "submit");
  assert.equal(added.status, 0, added.stderr);
  assert.equal(kinds(cwd).filter((one) => one === "task.add").length, 2, "第二条进账了");

  // 清单里列出的 T1 要再交一版：取消勾选写理由，再勾上交，两下都照收。
  writeEntry(cwd, "T1", { box: " ", why: "再改一版" });
  const undone = deed(cwd, "submit");
  assert.equal(undone.status, 0, undone.stderr + undone.stdout);
  writeEntry(cwd, "T1", { box: "x", claim: "再写一遍" });
  const redone = deed(cwd, "submit");
  assert.equal(redone.status, 0, redone.stderr + redone.stdout);
});

// 清单读得完读不完，靠它自己折起，不靠条数闸：还没出过清单的段也一样。
test("a segment that has never been briefed still takes the next entry", () => {
  const cwd = workspace("segment-cap-first");
  boot(cwd, "开始");
  const plan = planFile(cwd);
  const lines = ["# x", ""];
  for (let k = 1; k <= 20; k += 1) lines.push("- ? 第 " + k + " 条", "  标准：看：跑得通（命令退出 0）");
  fs.writeFileSync(plan, lines.join("\n") + "\n", "utf8");
  assert.equal(deed(cwd, "submit").status, 0);
  fs.writeFileSync(plan, fs.readFileSync(plan, "utf8").replace(/\s*$/u, "") + "\n- ? 第 21 条\n  标准：看：跑得通（命令退出 0）\n", "utf8");
  assert.equal(deed(cwd, "submit").status, 0, "第二十一条收下");
  const doc = fold(readEvents(cwd));
  assert.equal(doc.sessions[0].tasks.filter((one) => one.segment === "S01.1").length, 21);
});

// 清单被手改坏了（解析不了、或者已交付条目的 交付： 行被删掉）之后，得有一条命令按账本重画。
// 没有这一步，坏掉的那份只能靠人记得原本写的是什么。
test("a plan that was broken by hand can be redrawn from the ledger", () => {
  const cwd = workspace("plan-redo");
  boot(cwd, "开始");
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.md"), "x\n");
  assert.equal(deliverTask(cwd, "T1", "跑：跑得通", { file: "a.md" }).status, 0);

  const plan = planFile(cwd);
  // 手把它改坏：删掉交付行，再掺一行谁也不认识的字。
  const broken = fs.readFileSync(plan, "utf8").split("\n").filter((line) => !line.startsWith("  交付：" )).join("\n") + "\n这一行谁也看不懂\n";
  fs.writeFileSync(plan, broken, "utf8");
  assert.equal(deed(cwd, "submit").status, 1, "坏了的清单交不上去");

  assert.equal(deed(cwd, "plan").status, 1, "有文件时不带 --redo 不覆盖");
  const redrawn = deed(cwd, "plan", "--redo");
  assert.equal(redrawn.status, 0, redrawn.stderr);
  assert.match(redrawn.stdout, /重画/u);
  const after = fs.readFileSync(plan, "utf8");
  assert.match(after, /最近封存 · S01\.1：T1/u, "已交付的条目折回来（号还在）");
  assert.doesNotMatch(after, /  交付：跑：跑得通/u, "交过的条目不再逐条印交付行：事实在账本里");
  assert.doesNotMatch(after, /这一行谁也看不懂/u, "看不懂的那行没了");
  // 重画出来的那份与账本一致：submit 会说"没有要落的改动"（exit 1），
  // 但那不再是看不懂的行——这才是重画要的结果。
  const again = deed(cwd, "submit");
  assert.equal(again.status, 1);
  assert.match(again.stdout + again.stderr, /没有要落的改动/u, "重画之后与账本一致");
  assert.doesNotMatch(again.stdout + again.stderr, /看不懂/u);
});

// 改到下一段是决定，不是判决：要能撤回。
// 撤回之后条目回到接收交付的那一段；它走后空掉的那一段跟着消失，别留下一个只剩格子的"下一段"。
test("a carry can be taken back, and the segment it left disappears", () => {
  const cwd = workspace("carry-back");
  boot(cwd, "开始");
  addTask(cwd, "做一", "跑得通");
  addTask(cwd, "做二", "也跑得通");
  const plan = planFile(cwd);
  const text = () => fs.readFileSync(plan, "utf8");

  // 先在空标题的一节里写一条新条目：submit 领出下一段。
  fs.writeFileSync(plan, text().trimEnd() + "\n\n## \n\n- ? 做三\n  标准：看：三也跑得通（命令退出 0）\n", "utf8");
  assert.equal(deed(cwd, "submit").status, 0, "领一个下一段");
  let doc = fold(readEvents(cwd));
  const next = doc.sessions[0].segments.at(-1);
  assert.equal(next.id, "S01.2");

  // 把 T2 改到下一段。
  fs.writeFileSync(plan, text().replace("- [ ] T2 做二", "- [ ] T2 做二\n  改到下一段：这一轮先不做"), "utf8");
  assert.equal(deed(cwd, "submit").status, 0, "改到下一段");
  doc = fold(readEvents(cwd));
  assert.equal(doc.sessions[0].tasks.find((one) => one.id === "T2").segment, "S01.2");

  // 拿回来：把 T2 写回 S01.1 那一节、去掉 改到下一段：、写一行 理由：。
  const drop = (all, word) => {
    const out = [];
    let skip = false;
    for (const line of all) {
      if (/^- \[[ x~?]\] /u.test(line)) skip = line.includes(word);
      if (!skip) out.push(line);
    }
    return out;
  };
  const lines = drop(text().split("\n"), "T2 做二");
  const head = lines.findIndex((line) => /^## 段 S01\.1/u.test(line));
  lines.splice(head + 1, 0, "- [ ] T2 做二", "  标准：看：也跑得通（命令退出 0）", "  理由：这一轮就做，不必等", "");
  fs.writeFileSync(plan, lines.join("\n"), "utf8");
  const back = deed(cwd, "submit");
  assert.equal(back.status, 0, back.stdout + back.stderr);
  doc = fold(readEvents(cwd));
  assert.equal(doc.sessions[0].tasks.find((one) => one.id === "T2").segment, "S01.1", "回到接收交付的那一段");

  // 把 T3 也拿回来：S01.2 只剩格子，跟着消失。
  const again = drop(text().split("\n"), "T3 做三");
  const at11 = again.findIndex((line) => /^## 段 S01\.1/u.test(line));
  again.splice(at11 + 1, 0, "- [ ] T3 做三", "  标准：看：三也跑得通（命令退出 0）", "  理由：一起做");
  fs.writeFileSync(plan, again.join("\n"), "utf8");
  assert.equal(deed(cwd, "submit").status, 0);
  doc = fold(readEvents(cwd));
  assert.deepEqual(doc.sessions[0].segments.map((one) => one.id), ["S01.1"], "空掉的下一段消失了");
});

// 写了 理由： 却没东西可撤的那一条：要点名说出来，而不是只回一句"没有要落的改动"。
test("a reason with nothing to undo names the entry it belongs to", () => {
  const cwd = workspace("reason-nothing");
  boot(cwd, "开始");
  addTask(cwd, "做一", "跑得通");
  const plan = planFile(cwd);
  const text = fs.readFileSync(plan, "utf8");
  fs.writeFileSync(plan, text.replace("- [ ] T1 做一", "- [ ] T1 做一\n  理由：只是试试"), "utf8");
  const r = deed(cwd, "submit");
  assert.equal(r.status, 1);
  assert.match(r.stdout + r.stderr, /T1 没有改到下一段，也没有交付或放弃可撤回/u);
  assert.match(r.stdout + r.stderr, /没有可撤回的内容/u);
});

// 段关着不是一把锁：它只决定新活落到哪一段、交付往哪里加（§17.3）。
// 改标题、改依据、改标准不碰字节，也不把已经算清的活重新挂上——段照样是关的。
test("a closed segment still takes a new title, a new source and a new criteria", () => {
  const cwd = workspace("closed-edits");
  assert.equal(boot(cwd, "开始").status, 0);
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "a.txt"), "改动\n");
  deliverTask(cwd, "T1", "跑：跑得通", { file: "a.txt" });
  const closed = fold(readEvents(cwd)).sessions[0].segments.find((one) => one.id === "S01.1");
  assert.ok(closed.closedAt, "交付之后这一段已经关了");
  for (const ev of [
    { k: "task.title", id: "T1", title: "改过的标题" },
    { k: "task.context", id: "T1", source: "I1" },
    { k: "task.criteria", id: "T1", criteria: "改过的标准" },
  ])
    append(cwd, { ...ev, at: new Date().toISOString(), by: "agent", v: EVENT_VERSION });
  const after = fold(readEvents(cwd)).sessions[0];
  const task = after.tasks.find((one) => one.id === "T1");
  assert.equal(task.title, "改过的标题");
  assert.equal(task.source, "I1");
  assert.equal(task.criteria, "改过的标准");
  assert.ok(after.segments.find((one) => one.id === "S01.1").closedAt, "改说法不把这一段重新打开");
});
// 账本说交过、清单没勾：worker 走 deliver 时清单本来就不动（worker 不写清单）。
// 这不是撤回——撤回要写一行 理由：。从前这里整批拒，照它改还会往账本里落一条假撤回。
test("a list that lags behind the ledger is aligned, not read as a withdrawal", () => {
  const cwd = workspace("lag-behind");
  boot(cwd, "开始");
  addTask(cwd, "写一段", '看："说明"');
  assert.equal(deliverTask(cwd, "T1", "写完了").status, 0);
  // 把勾去掉、不写理由：这正是 deliver 之后清单的样子（清单没人动过）。
  writeEntry(cwd, "T1", { box: " " });
  const out = deed(cwd, "submit");
  assert.equal(out.status, 0, out.stderr + out.stdout);
  assert.match(out.stdout, /说明 · T1 在账本上已经交过，清单这一行没勾：按已交付算/u);
  const one = fold(readEvents(cwd)).sessions[0];
  assert.equal(one.tasks[0].status, "done", "账本上仍是已交付");
  assert.equal((one.tasks[0].evidence ?? []).length, 1, "没有多出一条假的撤回事件");
  // 真撤回照旧要理由：这条规矩没有松。
  writeEntry(cwd, "T1", { box: " ", why: "写错了" });
  const undo = deed(cwd, "submit");
  assert.equal(undo.status, 0, undo.stderr);
  assert.equal(fold(readEvents(cwd)).sessions[0].tasks[0].status, "todo", "写了理由就是撤回");
});

// 一条标准可以钉两个数：两段期望都要真跑，账本上两段都在（F18）。
test("one standard can pin two numbers, and both are really run", () => {
  const cwd = workspace("two-assertions");
  boot(cwd, "开始");
  fs.writeFileSync(path.join(cwd, "probe.mjs"), "console.log('overall tally constructive=5');\n", "utf8");
  addTask(cwd, "钉两个数", "看：\"tally\"");
  const claim = '钉了两个数；期望：node probe.mjs => "overall tally"；期望：node probe.mjs => "constructive=5"';
  const out = deliverTask(cwd, "T1", claim);
  assert.equal(out.status, 0, out.stderr + out.stdout);
  const ev = fold(readEvents(cwd)).sessions[0].tasks[0].evidence.at(-1);
  assert.deepEqual((ev.expects ?? []).map((x) => x.want), ["overall tally", "constructive=5"], "两段都真跑过、都记下");
  // 第二段钉的东西不在输出里：整批不记，并指出是哪一条期望没跑出来。
  addTask(cwd, "钉一个没有的数", "看：\"tally\"");
  const bad = deliverTask(cwd, "T2", '期望：node probe.mjs => "overall tally"；期望：node probe.mjs => "constructive=99"');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /constructive=99/u, "点名是哪一段没跑出来");
});

// 文档类交付：标准指着文件里的那句话，系统当场核——标题是作者自己起的，等于自证（F9）。
test("a doc criterion that points at a sentence is checked, not taken on faith", () => {
  const cwd = workspace("doc-assertion");
  boot(cwd, "开始");
  fs.mkdirSync(path.join(cwd, "docs"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "docs", "a.md"), "## 处置候选\n不排序、不推荐\n", "utf8");
  addTask(cwd, "写处置候选", "看：docs/a.md 里写着「不排序、不推荐」");
  const out = deliverTask(cwd, "T1", "docs/a.md 写了三个处置候选");
  assert.equal(out.status, 0, out.stderr + out.stdout);
  const ev = fold(readEvents(cwd)).sessions[0].tasks[0].evidence.at(-1);
  assert.deepEqual(ev.checked, [{ path: "docs/a.md", want: "不排序、不推荐" }], "核过的那句话记在账本上");
  assert.match(out.stdout, /核过文件 docs\/a\.md 里「不排序、不推荐」/u);
  // 那句话不在文件里：整批不记，并说清是哪一句话。
  addTask(cwd, "写第二条", "看：docs/a.md 里写着「替主人选边」");
  const bad = deliverTask(cwd, "T2", "写了第二条");
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /替主人选边/u);
});

// --check 在两个数对不上时先说一句：抄错一个数，记账之后就只剩作废重开（F12 的替代路）。
test("a check run points out a standard and a delivery that disagree about the number", () => {
  const cwd = workspace("number-mismatch");
  boot(cwd, "开始");
  addTask(cwd, "跑一遍", "期望：node --test => 416 pass");
  writeEntry(cwd, "T1", { box: "x", claim: "跑了 43/50" });
  const out = deed(cwd, "submit", "--check");
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /T1 的标准说「416 pass」，交付行写的是 43\/50：两处数不一致/u);
  // 对得上就不响：这不是一条规矩，只是一句提醒。
  writeEntry(cwd, "T1", { box: "x", claim: "跑了 416/416" });
  const quiet = deed(cwd, "submit", "--check");
  assert.doesNotMatch(quiet.stdout, /两处数不一致/u);
});

// 标准是账本里的那一条，不是草稿上的一行：手改清单时把 标准： 删掉很常见，
// 从前核文件用的是草稿那条（空的），于是「指着文件里那句话」的标准被静默跳过，
// 交付照样记成「只是说法」——「核过」一个字都没留下。这一条来自在 deed 自己的账本上真跑一期。
test("a delivery is checked against the ledger standard even when the draft line is gone", () => {
  const cwd = workspace("standard-from-ledger");
  assert.equal(boot(cwd, "标准在账本里").status, 0);
  fs.writeFileSync(path.join(cwd, "doc.md"), "开头\n");
  assert.equal(addTask(cwd, "写一句话", '看：doc.md 里写着「那句话」').status, 0);
  // 手改清单：把标准那一行删掉，再勾上交付。
  writePlan(cwd, readPlan(cwd).split("\n").filter((line) => !line.startsWith("  标准：")).join("\n"));
  writeEntry(cwd, "T1", { box: "x", claim: "写好了" });
  const refused = deed(cwd, "submit");
  assert.equal(refused.status, 1, "文件里没有那句话，交付不成立");
  assert.match(refused.stderr + refused.stdout, /doc\.md/u);
  assert.equal(readEvents(cwd).filter((one) => one.k === "task.done").length, 0);
  // 把那句话写进去，再交一次：这次核得过，账本上留下核过的那一格。
  fs.writeFileSync(path.join(cwd, "doc.md"), "那句话\n");
  assert.equal(deed(cwd, "submit").status, 0);
  const done = readEvents(cwd).find((one) => one.k === "task.done");
  assert.equal(done.checked[0].want, "那句话");
});

// 别人领走的条目，submit 交不了：拒绝里要给出一条真能敲的命令。
// 这一条来自在 deed 自己的账本上真跑一期：state 说「勾上再 submit」，submit 拒了，两句话里都没有路。
test("a delivery that belongs to someone else names the command that would work", () => {
  const cwd = workspace("someone-elses-claim");
  assert.equal(boot(cwd, "有人领了的活").status, 0);
  fs.writeFileSync(path.join(cwd, "doc.md"), "那句话\n");
  assert.equal(addTask(cwd, "别人那条", "看：doc.md 里写着「那句话」").status, 0);
  assert.equal(deed(cwd, "claim", "T1", "--worker", "W1", "--paths", "doc.md").status, 0);
  writeEntry(cwd, "T1", { box: "x", claim: "写好了" });
  const refused = deed(cwd, "submit");
  assert.equal(refused.status, 1, "领走的条目不能由 submit 替人交");
  assert.match(refused.stderr, /deed deliver T1 --worker W1 --claim/u, "拒绝要给出能敲的那条命令");
  assert.equal(readEvents(cwd).filter((one) => one.k === "task.done").length, 0);
});

// 账本已经交过、清单这句只是写得不一样（少个分号、换个说法）：清单落后于账本，
// 按账本重画就是；不劝人撤回——撤回是取消勾选 + 理由那条路，不是对齐的路。
test("a delivery line that differs from the ledger is redrawn from the ledger", () => {
  const cwd = workspace("redrawn-claim");
  boot(cwd, "对齐");
  addTask(cwd, "一条活", "c");
  addTask(cwd, "另一条", "c");
  fs.writeFileSync(path.join(cwd, "a.txt"), "x\n");
  writeEntry(cwd, "T1", { box: "x", claim: "写完了" });
  assert.equal(deed(cwd, "submit").status, 0);
  const before = readEvents(cwd).filter((one) => one.k === "task.done").length;
  // 账本已经交过，清单是手写回来的一版：勾着，交付那句话少了一个句号。
  // 清单重画时把交过的条目收回注释，所以这一版只能照人手写的样子给出来。
  writePlan(
    cwd,
    ["# 这一期要做成什么", "对齐", "", "## 段", "- [x] T1 一条活", "  交付：写完了。", "- [ ] T2 另一条", "  标准：看：c（命令退出 0）"].join("\n"),
  );
  const out = deed(cwd, "submit");
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /按账本重画/u, "说清这一行是重画，不是新的一次交付");
  assert.equal(readEvents(cwd).filter((one) => one.k === "task.done").length, before, "没有再记一条交付");
});

// --check 印的是「这一次会落哪几条」，事件名不足以核对：读到 task.add · T7 还要回头翻清单对号。
test("a dry check names the task it is about to add", () => {
  const cwd = workspace("check-names-the-task");
  assert.equal(boot(cwd, "先看看").status, 0);
  writePlan(cwd, ["# 这一期要做成什么", "- ? 把退款重试补上", '  标准：期望：node --version => "v"'].join("\n"));
  const out = deed(cwd, "submit", "--check");
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /task\.add · T1 · 把退款重试补上/u, "事件行要带标题");
  assert.equal(readEvents(cwd).filter((one) => one.k === "task.add").length, 0, "--check 不记账");
});
