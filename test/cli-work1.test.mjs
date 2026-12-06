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
import { CLI, OFF, deed, later, gate, judgeAll, judgeHere, signHere, judged, kinds, briefs, proof, writeLines, planFile, writePlan, readPlan, freshPlan, addTask, deliverTask, undoDelivery, dropTask, startReview, answer, writeEntry, acceptDir } from "./support/cli.mjs";


test("an entry needs a standard of done, and the plan says so instead of recording it", () => {
  const cwd = workspace("task");
  deed(cwd, "init", "--said", "开始");
  writePlan(cwd, ["# 这一期要做成什么", "写一句话。", "", "- ? 只有标题"].join("\n"));
  const run = deed(cwd, "submit");
  assert.equal(run.status, 1, "没有标准就没有做完的样子");
  assert.match(run.stderr, /标准/u);
});


// --- What the two independent reviews found, one guard per test ---------------

test("a fail sends the named work back, so a pass cannot land until it is delivered again", () => {
  const cwd = workspace("verdict-order");
  deed(cwd, "init", "--said", "改重放函数");
  addTask(cwd, "改重放", "同账本同文档", "--files", "core/fold.mjs");
  deliverTask(cwd, "T1", "node --test");
  startReview(cwd, "S01.1");
  // 不通过就是结论文件里有一条「没达成」：退回的条目由它推出来，没有单独的 --rework。
  const failed = answer(cwd, "S01.1", {
    verdict: "不通过",
    rows: [{ id: "T1", verdict: "unmet", note: "没有并发记录" }],
    why: "没有并发记录",
  });
  assert.equal(failed.status, 0, failed.stderr);
  assert.match(failed.stdout, /退回 T1/u);
  const back = deed(cwd, "state");
  assert.match(back.stdout, /deed submit/, "点名的那条回到未做，下一步是在清单里再勾一次");
  // 那一条还没交：这一段出不了清单，也就落不下一份 pass。
  const early = startReview(cwd, "S01.1");
  assert.equal(early.status, 1, "在案的不合格不能被一份新清单顶掉");
  assert.match(early.stderr, /还有没交付的条目/u);
  assert.equal(readEvents(cwd).filter((one) => one.k === "review.log").length, 1, "被拒的那条不进账本");
  assert.equal(deliverTask(cwd, "T1", "跑了 8 个并发").status, 0);
  startReview(cwd, "S01.1");
  const after = answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] });
  assert.equal(after.status, 0, "重新交付、重新审过才放行");
  assert.match(after.stdout, /结论已落/, "审查通过只落结论，不再等第二个人的判决");
  assert.match(deed(cwd, "state").stdout, /下一步 · user · 签收/, "活都有着落：下一步是签收");
});



test("a fail names every task it sends back", () => {
  const cwd = workspace("rework-many");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "一", "c", "--files", "core/a.mjs");
  addTask(cwd, "二", "c", "--files", "core/b.mjs");
  deliverTask(cwd, "T1", "写完了");
  deliverTask(cwd, "T2", "写完了");
  startReview(cwd, "S01.1");
  const back = answer(cwd, "S01.1", {
    verdict: "不通过",
    rows: [
      { id: "T1", verdict: "unmet", note: "两处都要补" },
      { id: "T2", verdict: "unmet", note: "两处都要补" },
    ],
    why: "两处都要补",
  });
  assert.equal(back.status, 0, back.stdout + back.stderr);
  assert.match(back.stdout, /退回 T1、T2/u);
  const state = deed(cwd, "state");
  assert.match(state.stdout, /○ T1/);
  assert.match(state.stdout, /○ T2/);
});



test("a delivery that said the wrong thing is taken back, not rewritten", () => {
  const cwd = workspace("undo");
  deed(cwd, "init", "--said", "开始");
  const said = addTask(cwd, "先说一句要做的事", "做完了", "--files", "proof.txt");
  assert.equal(said.status, 0);
  const pinned = proof(cwd);
  assert.equal(deliverTask(cwd, "T1", "说要被撤回的那条", { file: pinned }).status, 0);
  const undo = undoDelivery(cwd, "T1", "这条交付是我手滑打进去的乱码");
  assert.equal(undo.status, 0);
  assert.match(undo.stdout, /撤回 · T1/, "撤回这一个动词就够了");

  const after = deed(cwd, "state");
  assert.match(after.stdout, /（未做 1 · 已交付 0）/, "收回之后这条又回到未做");
  assert.match(after.stdout, /deed submit/, "下一步重新是在清单里交付它");

  assert.equal(deliverTask(cwd, "T1", "这次说的是真的").status, 0);
  assert.deepEqual(kinds(cwd).filter((one) => one.startsWith("task.")), ["task.add", "task.done", "task.undo", "task.done"]);

  assert.equal(startReview(cwd).status, 0);
  const handed = briefs(cwd).map((one) => path.join(acceptDir(cwd), one)).sort().pop();
  const text = fs.readFileSync(handed, "utf8");
  assert.equal(text.includes("说要被撤回的那条"), false, "撤回的那条不算数");
  assert.match(text, /- 撤回的交付：这条交付是我手滑打进去的乱码/, "清单要说清哪一条不算数");
  assert.match(text, /- 交付†：这次说的是真的/);
  // 撤回的那条从账本里消失了，可它当时指着哪份字节是复核这条撤回的唯一依据。
  assert.match(text, /它当时动过的是 proof\.txt/, "撤回也要说清它当时指着什么");
  const taken = readEvents(cwd).find((one) => one.k === "task.undo");
  // 写在账本那一行上的，不是重放时算出来的：重放会跟着将来的形状改口。
  assert.equal(taken.undoes[0].path, "proof.txt", "撤回那行自己带着被撤的路径");
  const logged = fold(readEvents(cwd)).sessions[0].tasks[0].undone;
  assert.equal(logged.length, 1, "账本里留下一条撤回记录");
  assert.equal(logged[0].undoes[0].path, "proof.txt", "撤回带上被撤那条记下的文件");
  assert.equal(taken.id, "T1");
});


// 只删不改也算动过：那时没有字节可记，但改动的痕迹在 changed 上。
// 少了这一条，删掉一份文件就再也没法在清单里交这一条。
test("a delivery that only removes a file still points at the change it made", () => {
  const cwd = workspace("delete-only");
  deed(cwd, "init", "--said", "开始");
  fs.writeFileSync(path.join(cwd, "gone.md"), "x");
  addTask(cwd, "先把文件建出来", "它在", "--files", "gone.md");
  assert.equal(deliverTask(cwd, "T1", "建了 gone.md").status, 0);
  addTask(cwd, "再把它删掉", "它不在了", "--files", "gone.md");
  fs.rmSync(path.join(cwd, "gone.md"));
  freshPlan(cwd);
  fs.writeFileSync(
    planFile(cwd),
    ["# 这一期要做成什么", "把那份文件建出来，再删掉。", "", "- [x] T1 先把文件建出来", "  标准：看：它在（命令退出 0）", "  交付：建了 gone.md", "", "- [x] T2 再把它删掉", "  标准：看：它不在了（命令退出 0）", "  交付：gone.md 已删"].join("\n") + "\n",
  );
  const run = deed(cwd, "submit");
  assert.equal(run.status, 0, run.stderr);
  const done = readEvents(cwd).filter((one) => one.k === "task.done" && one.id === "T2").at(-1);
  assert.deepEqual(done.files, [{ path: "gone.md" }], "只删不改也算动过：文件走了，路径留下");
  assert.deepEqual(done.changed, ["gone.md"], "可它确实动过那条路径");
});




// 主路线是清单：把勾去掉再加一行 理由：。它落的那一行，同样要写清撤的是哪份字节——
// 两条入口落的是同一个事实，只有一条写了就等于事实写在半路上。
test("taking a delivery back from the plan records the bytes too", () => {
  const cwd = workspace("undo-plan");
  deed(cwd, "init", "--said", "开始");
  const pinned = proof(cwd);
  addTask(cwd, "先说一句要做的事", "做完了");
  assert.equal(deliverTask(cwd, "T1", "说要被撤回的那条", { file: pinned }).status, 0);
  freshPlan(cwd);
  fs.writeFileSync(
    planFile(cwd),
    ["# 这一期要做成什么", "先说一句要做的事。", "", "- [ ] T1 先说一句要做的事", "  标准：看：做完了（命令退出 0）", "  理由：这条交付是我手滑打进去的乱码"].join("\n") + "\n",
  );
  const run = deed(cwd, "submit");
  assert.equal(run.status, 0, run.stderr);
  const taken = readEvents(cwd).find((one) => one.k === "task.undo");
  assert.equal(taken.undoes[0].path, "proof.txt", "清单那条路也要把被撤的文件写进账本");
});


test("taking back a delivery that never landed is refused, and nothing is written", () => {
  const cwd = workspace("undo-empty");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "一条还没交的任务", "做完了");
  const run = undoDelivery(cwd, "T1", "手滑");
  assert.equal(run.status, 1);
  // 拒的时候要点名说是哪一条：只回一句"没有要落的改动"，写的人不知道该去哪找。
  assert.match(run.stderr, /T1 没有改到下一段，也没有交付或放弃可撤回/u);
  assert.equal(kinds(cwd).includes("task.undo"), false);
});














// 不通过就是结论文件里至少一条「没达成」：一条都没有的「不通过」没人能接。
// 跳过与不通过都还要一句为什么；通过不要求。
test("a failing conclusion that names nobody is refused, and nothing lands", () => {
  const cwd = workspace("fail-names");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "交一条", "交了", "--files", "proof.txt");
  deliverTask(cwd, "T1", "交了");
  startReview(cwd, "S01.1");
  // 每条都判「达成」却说不过：退回的条目一条也写不出来，整批拒。
  const nameless = answer(cwd, "S01.1", { verdict: "不通过", rows: [{ id: "T1", verdict: "met" }], why: "不行" });
  assert.equal(nameless.status, 1, "不点名的结论没人能接");
  assert.match(nameless.stderr, /没有一条「没达成」/u);
  assert.equal(readEvents(cwd).filter((one) => one.k === "review.log").length, 0, "被拒的结论一条都不写");

  // 点名了却不写为什么：接着补的人不知道补什么。另起一个工作区，拿一份没被改过的结论文件。
  const again = workspace("fail-no-why");
  deed(again, "init", "--said", "开始");
  addTask(again, "交一条", "交了", "--files", "proof.txt");
  deliverTask(again, "T1", "交了");
  startReview(again, "S01.1");
  const unclear = answer(again, "S01.1", { verdict: "不通过", rows: [{ id: "T1", verdict: "unmet", note: "不行" }] });
  assert.equal(unclear.status, 1, "不通过要说为什么");
  assert.match(unclear.stderr, /「为什么」里要写一句/u);
  // 写得完整的那一份才落得下去。
  const ok = answer(again, "S01.1", { verdict: "不通过", rows: [{ id: "T1", verdict: "unmet", note: "不行" }], why: "不行" });
  assert.equal(ok.status, 0, ok.stderr);
});



// 清单是两面都能改的那一个文件：一条命令一次落整批，新条目自己领号。

test("a plan lands as one batch: a ? takes a number, a tick is a delivery", () => {
  const cwd = workspace("plan-batch");
  deed(cwd, "init", "--said", "开始");
  deed(cwd, "say", "把清单做成一个文件");
  assert.equal(deed(cwd, "plan").status, 0);
  assert.match(readPlan(cwd), /# 这一期要做成什么/);
  writePlan(
    cwd,
    ["# 这一期要做成什么", "把清单做成一个文件。", "", "- ? 写一份说明", "  标准：看：docs/a.md 有一句话（命令退出 0）", "", "- ? 写另一份说明", "  标准：看：docs/b.md 有一句话（命令退出 0）"].join("\n"),
  );
  const first = deed(cwd, "submit");
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /写进清单 · T1 · S01\.1 · 写一份说明/, "领号时把落进哪一段一起说出来");
  assert.match(first.stdout, /写进清单 · T2 · S01\.1 · 写另一份说明/);
  assert.match(readPlan(cwd), /- \[ \] T1 写一份说明/, "领到的号要写回清单，不然下一次 submit 会再加一条");

  fs.mkdirSync(path.join(cwd, "docs"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "docs", "a.md"), "a", "utf8");
  fs.writeFileSync(path.join(cwd, "docs", "b.md"), "b", "utf8");
  writePlan(
    cwd,
    readPlan(cwd)
      .replace("- [ ] T1 写一份说明", "- [x] T1 写一份说明")
      .replace("  标准：看：docs/a.md 有一句话（命令退出 0）", "  标准：看：docs/a.md 有一句话（命令退出 0）\n  交付：写了 docs/a.md"),
  );
  const second = deed(cwd, "submit");
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /交付 · T1 · 写了 docs\/a.md/);
  assert.match(second.stdout, /记账后核对 · 1 条都对得上当时那份内容/u, "记账之后核一遍：这条记录指得到东西吗，指不到就说出来");
  const done = readEvents(cwd).find((one) => one.k === "task.done" && one.id === "T1");
  assert.ok(done.files.some((one) => one.path === "docs/a.md"), "勾上就是交付：submit 按工作区自己称，记下动过的文件");
  assert.equal(done.evidence, "写了 docs/a.md", "交付记录就是清单上那一行");

  // 交过的条目在草稿上折成一行：撤回就从那里写回来（标题与标准由账本说）。
  writeEntry(cwd, "T1", { box: " ", why: "这份说明写错了" });
  const undone = deed(cwd, "submit");
  assert.equal(undone.status, 0, undone.stderr);
  assert.match(undone.stdout, /撤回 · T1 · 这份说明写错了/);

  writePlan(cwd, readPlan(cwd).replace("- [ ] T2 写另一份说明", "~~ T2 写另一份说明").replace("  标准：看：docs/b.md 有一句话（命令退出 0）", "  标准：看：docs/b.md 有一句话（命令退出 0）\n  理由：不需要了"));
  const dropped = deed(cwd, "submit");
  assert.equal(dropped.status, 0, dropped.stderr);
  assert.match(dropped.stdout, /放弃 · T2 · 不需要了/);
  // 清单按状态分组印：一条了结就会把它自己挪到下半截，所以先后那一条（task.order）
  // 可能出现——它是这一改动带来的真事实，不算噪声。这里只盯四种实打实的动作。
  assert.deepEqual(
    kinds(cwd).filter((one) => one.startsWith("task.") && one !== "task.order"),
    ["task.add", "task.add", "task.done", "task.undo", "task.drop"],
  );
});


// 一次只加条目的 submit 不该刷新基线：否则它把工作区里等着被交付的改动吃掉，
// 下一条交付看起来"什么都没动"——那是数据丢失，不是干净。

// 签收要求全部结清；做不到的那一期要有一条走得通的出口——把这一期搁下：
// 不签收，也不再往里加活，理由留在账本上。它与人按不按无关，命令面就该走。
test("a period can be put down instead of signed", () => {
  const cwd = workspace("shelve");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "做一条", "在做");
  const bare = deed(cwd, "sign", "--shelve");
  assert.equal(bare.status, 1, "不写理由不放行");
  assert.match(bare.stderr, /为什么/u);
  const put = deed(cwd, "sign", "--shelve", "--why", "这一期先放下");
  assert.equal(put.status, 0, put.stdout + put.stderr);
  const session = fold(readEvents(cwd)).sessions[0];
  assert.equal(session.closeKind, "shelved");
  assert.notEqual(session.closedAt, null, "结束时刻落下了");
  // 搁下只是把这一份归档：它还聚焦着，接着写就变回活跃；要另起一份是 deed open（显式）。
  assert.match(deed(cwd, "sessions").stdout, /归档/u, "搁下的那一份列在归档里");
  const after = deed(cwd, "say", "下一件事");
  assert.equal(after.status, 0, after.stdout + after.stderr);
  assert.equal(fold(readEvents(cwd)).sessions.length, 1, "记一轮不凭空另开一份档案");
  assert.match(deed(cwd, "state").stdout, /状态 · 活跃/u, "写进新活，它自己从归档变回活跃");
  assert.equal(deed(cwd, "open").status, 0, "另起一份要走 deed open");
  assert.equal(fold(readEvents(cwd)).sessions.length, 2);
  // 开档时目标已经说得清：一道命令把它记下，不必先 open 再 goal。
  const aimed = deed(cwd, "open", "--goal", "把第二份做完");
  assert.equal(aimed.status, 0, aimed.stdout + aimed.stderr);
  assert.match(aimed.stdout, /目标 · 把第二份做完/u);
  const born = fold(readEvents(cwd)).sessions.at(-1);
  assert.equal(born.goal?.text, "把第二份做完", "目标句和开档落在同一份账上");
  assert.equal(fold(readEvents(cwd)).focus, born.id, "焦点跟着新档案走");
});

// 一条任务只有标题与标准，读的人不知道它为什么在这儿——陌生人接手时只能猜。
// 背景是写给人理解用的那一行；它与标准分开放，判定不读它。
// 标准写的是「代码里有什么」时，它跟着实现走：实现被删，这句话就永远立不住。
// 现象不这样过期——现象没了就是真没做到。所以点了文件的标准要被问一句怎么核。
// 段可以提前存在：审查还没开始时，往哪一段写活都行，甚至可以往后开段。
// 但执行只发生在当前段——要做段外的活，先把那条任务挪进本段（D10）。
test("a segment can be opened ahead, and only the taking one takes deliveries", () => {
  const cwd = workspace("preplan");
  deed(cwd, "init", "--said", "开始");
  fs.writeFileSync(path.join(cwd, "a.txt"), "a\n");
  fs.writeFileSync(path.join(cwd, "b.txt"), "b\n");
  writePlan(cwd, [
    "# 这一期要做成什么", "预排一段。", "",
    "## （一节）", "- ? 第一条", "  标准：看：a.txt 在（命令退出 0）", "",
    "## （后面那一段）", "- ? 第二条", "  标准：看：b.txt 在（命令退出 0）",
  ].join("\n"));
  const out = deed(cwd, "submit");
  assert.equal(out.status, 0, out.stdout + out.stderr);
  const segments = fold(readEvents(cwd)).sessions[0].segments;
  assert.deepEqual(segments.map((one) => one.id), ["S01.1", "S01.2"], "往后那一段也开出来了");
  assert.equal(fold(readEvents(cwd)).sessions[0].tasks[1].segment, "S01.2", "条目落在它自己那一节");
  // 往后面那一段交付：拒，并指到当前收活的是哪一段。
  const planned = readPlan(cwd).replace("- [ ] T2 第二条", "- [x] T2 第二条")
    .replace("  标准：看：b.txt 在（命令退出 0）", "  标准：看：b.txt 在（命令退出 0）\n  交付：写了 b.txt");
  writePlan(cwd, planned);
  const refused = deed(cwd, "submit");
  assert.equal(refused.status, 1, "段外交付：拒");
  assert.match(refused.stdout + refused.stderr, /S01\.2 还没轮到/u);
  assert.match(refused.stdout + refused.stderr, /现在收活的是 S01\.1/u, "告诉你该往哪一段做");
});

// 标准只认两种写法。不点文件的断言也拒：它同样是关于实现的，实现被删就永远立不住
// （这一期真吃过这个亏：三条规模尺被删，写着「规模三条进 needsReview」的标准当天就作废）。
test("a criterion has to say what to run or what to look at", () => {
  const of = (criteria, fresh) => {
    const cwd = workspace("criterion-" + fresh);
    deed(cwd, "init", "--said", "开始");
    writePlan(cwd, ["# 这一期要做成什么", "写一条。", "", "- ? 一条", "  标准：" + criteria].join("\n"));
    return deed(cwd, "submit");
  };
  const bare = of("看：core/policy/review/scale.mjs 里有三条规模尺", "bare");
  assert.equal(bare.status, 1, "拿实现当标准：拒");
  assert.match(bare.stdout + bare.stderr, /代码文件|只认两种写法/u, "说清是哪一种不收");
  assert.match(bare.stdout + bare.stderr, /期望：/u, "告诉它该写成什么");
  assert.equal(of("跑得通", "plain").status, 1, "谁都说不清怎么看的话也拒");
  assert.equal(of("看：", "hollow").status, 1, "冒号后面断了的也拒");
  assert.equal(of("看：我觉得没问题", "praise").status, 1, "只剩一句评价的也拒：评价由审查者下");
  // 两份结论点过的三处：期望少了右半边、左边不是命令、看后面只有一句判断。
  assert.equal(of("期望：跑得通 =>", "half").status, 1, "期望少一半也拒");
  assert.equal(of("期望：跑得通 => 全绿", "notcmd").status, 1, "左边敲不出来也拒");
  assert.equal(of("看：改好了", "judge").status, 1, "看后面只有一句判断也拒");
  assert.equal(of("看：跑得通", "judge2").status, 1, "「跑得通」正是拒绝话术自己举的例子");
  assert.equal(of("看：这一屏上不再出现「要重审」", "anchor").status, 0, "指得出屏上的字：过");
  // 第五份结论点的两类：英文判断句、指着实现又带个数字的断言。
  assert.equal(of("看：all good", "ascii1").status, 1, "一句英文判断也拒");
  assert.equal(of("看：everything works", "ascii2").status, 1, "换成英文不改变它是一句判断");
  assert.equal(of("看：core/policy/review/scale.mjs 里有 3 条规模尺", "impl2").status, 1, "指着实现又添个数字，照样拒");
  assert.match(of("看：core/policy/review/scale.mjs 里有 3 条规模尺", "impl3").stderr, /代码文件/u, "说清是「指着实现」这一件事");
  assert.equal(of("期望：node --test test/cli-work1.test.mjs => 129/129", "ran").status, 0, "跑得出来：过");
  assert.equal(of("看：这一屏上不再出现「要重审」", "seen").status, 0, "看得出来的样子：过");
});

test("an entry carries a line of background a stranger can read", () => {
  const cwd = workspace("background");
  deed(cwd, "init", "--said", "开始");
  writePlan(cwd, [
    "# 这一期要做成什么", "做完这一条。", "",
    "- ? 加一行背景", "  背景：没人读过前面几轮，靠这一句才敢动手", "  标准：看：清单上印出这一条的号 T1",
  ].join("\n"));
  const out = deed(cwd, "submit");
  assert.equal(out.status, 0, out.stdout + out.stderr);
  const task = fold(readEvents(cwd)).sessions[0].tasks[0];
  assert.equal(task.background, "没人读过前面几轮，靠这一句才敢动手");
  // 画出来的清单把它带着：重画一次也还在（那一行是账本里的事实，不是手写的草稿）。
  deed(cwd, "plan", "--redo");
  assert.match(readPlan(cwd), /  背景：没人读过前面几轮，靠这一句才敢动手/u);
  // 旧条目没有背景：不报错、不印空行。
  const before = readPlan(cwd).replace("  背景：没人读过前面几轮，靠这一句才敢动手\n", "");
  writePlan(cwd, before);
  assert.equal(deed(cwd, "submit").status, 1, "没有改动：只删了背景那一行不算改");
});

test("adding an entry does not swallow the paths waiting to be delivered", () => {
  const cwd = workspace("plan-baseline");
  deed(cwd, "init", "--said", "开始");
  deed(cwd, "say", "写一份说明");
  fs.mkdirSync(path.join(cwd, "docs"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "docs", "a.md"), "a", "utf8");
  writePlan(cwd, ["# 这一期要做成什么", "- ? 写一份说明", "  标准：看：docs/a.md 有一句话（命令退出 0）"].join("\n"));
  assert.equal(deed(cwd, "submit").status, 0, "只加条目这一次不该失败");
  writePlan(
    cwd,
    readPlan(cwd)
      .replace("- [ ] T1 写一份说明", "- [x] T1 写一份说明")
      .replace("  标准：看：docs/a.md 有一句话（命令退出 0）", "  标准：看：docs/a.md 有一句话（命令退出 0）\n  交付：写了 docs/a.md"),
  );
  assert.equal(deed(cwd, "submit").status, 0);
  const done = readEvents(cwd).find((one) => one.k === "task.done");
  assert.ok(done.files.some((one) => one.path === "docs/a.md"), "基线没被上一条只加条目的 submit 吃掉");
  assert.deepEqual(done.changed, ["docs/a.md"], "动过的那一份记在这一条上");
});

// T140：完成一条不该让后面每条都落一条先后——先后只在相对次序真变了时才写。
test("the row order is the plan file's business: no entry ever carries a position", () => {
  const cwd = workspace("order-gone");
  deed(cwd, "init", "--said", "开始");
  for (const name of ["一", "二", "三"]) addTask(cwd, "做" + name, "跑得通");
  const orders = () => fold(readEvents(cwd)).sessions[0].tasks.map((one) => one.order);
  assert.deepEqual(orders(), [null, null, null], "新条目不再领号：位置由清单的行序回答");
  deliverTask(cwd, "T1", "做完一：node --test 1/1");
  assert.equal(readEvents(cwd).filter((one) => one.k === "task.order").length, 0, "做完一条不落位置记录");
  // 把没做完的两条上下调换：账本一个字不动，顺序只在清单里。
  const lines = readPlan(cwd).split(/\r?\n/u);
  const at2 = lines.findIndex((one) => one.startsWith("- [ ] T2 "));
  const at3 = lines.findIndex((one) => one.startsWith("- [ ] T3 "));
  assert.ok(at2 >= 0 && at3 > at2, "两条都还在待办里");
  const block = (from) => { let to = from + 1; while (to < lines.length && !lines[to].startsWith("- [")) to += 1; return lines.slice(from, to); };
  const b2 = block(at2);
  const b3 = block(at3);
  lines.splice(at3, b3.length, ...b2);
  lines.splice(at2, b2.length, ...b3);
  writePlan(cwd, lines.join("\n"));
  const moved = deed(cwd, "submit");
  assert.equal(moved.status, 1, "只挪了两行：账本无可记");
  assert.match(moved.stderr, /没有要落的改动/, "顺序不在账本里，挪行不是一次改动");
  assert.equal(readEvents(cwd).filter((one) => one.k === "task.order").length, 0, "调换两行也不记账：那是排版");
  assert.deepEqual(fold(readEvents(cwd)).sessions[0].tasks.map((one) => one.order), [null, null, null], "账本里没有位置这回事");
  });

// 清单里四组（在做 / 等着 / 交过 / 不做了）之间空一行：挨着写就分不出哪几条是交过的。
test("the plan puts a blank line between the groups", () => {
  const cwd = workspace("plan-groups");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "第一条", "跑得通");
  addTask(cwd, "第二条", "跑得通");
  addTask(cwd, "第三条", "跑得通");
  dropTask(cwd, "T3", "不做了");
  const lines = readPlan(cwd).split("\n");
  const heads = lines.map((one, i) => (/^<!-- (在做|等着|交过的|不做了的)/u.test(one) ? i : -1)).filter((i) => i >= 0);
  assert.ok(heads.length >= 2, "至少两组才谈得上组间");
  for (const i of heads.slice(1)) assert.equal(lines[i - 1], "", "每组前面空一行");
});

// 成立与出口现在也能在命令面上走，但第一个位置参数写成 release/establish 时不能降级成
// 「新建一个叫 release 的议题」：那两个词是开关，不是标题。
test("a bare release or establish is a switch, not a topic title", () => {
  const cwd = workspace("topics-are-panel-only");
  deed(cwd, "init", "--said", "开始");
  for (const one of ["release", "establish"]) {
    const run = deed(cwd, "topic", one, "I1", "--body", "正文");
    assert.notEqual(run.status, 0, one + " 不是标题");
    assert.match(run.stderr, /议题|放号|I\d/u);
  }
  assert.equal(kinds(cwd).filter((one) => one === "topic.create").length, 0, "一个字都没落");
});
