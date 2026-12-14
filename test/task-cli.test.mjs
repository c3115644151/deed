// 条目层的两条路：命令（deed task …）与清单（改文件 + submit）。
// 命令是主入口，清单是同步视图——两条路落的是同一批事件，账本读不出区别。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { readEvents } from "../lib/store.mjs";
import { fold } from "../core/fold.mjs";
import { deed, boot, readPlan, taskAdd, writePlan } from "./support/cli.mjs";

const kinds = (cwd) => readEvents(cwd).map((one) => one.k);

test("a task can be added and delivered from the command line, and the list follows", () => {
  const cwd = workspace("task-cli");
  assert.equal(boot(cwd, "命令写条目").status, 0);
  const added = deed(cwd, "task", "add", "把退款重试补上", "--criteria", '期望：node --version => "v"', "--background", "来自上一期");
  assert.equal(added.status, 0, added.stderr);
  assert.match(added.stdout, /条目 · T1/u);
  assert.ok(kinds(cwd).includes("task.add"));
  // 清单是视图：命令记账之后它自己重画，T1 与背景都在上面。
  const drawn = readPlan(cwd);
  assert.match(drawn, /T1 把退款重试补上/u);
  assert.match(drawn, /背景：来自上一期/u);

  fs.writeFileSync(path.join(cwd, "a.txt"), "x\n");
  const done = deed(cwd, "task", "done", "T1", "--claim", "改了一行");
  assert.equal(done.status, 0, done.stderr);
  assert.match(done.stdout, /交付 · T1/u);
  const session = fold(readEvents(cwd)).sessions[0];
  assert.equal(session.tasks[0].status, "done");
  assert.equal(session.tasks[0].evidence.at(-1).claim, "改了一行");
  assert.equal(session.segments[0].closedAt !== null, true, "每条都有着落，这一段自己关");
});


// 最硬的一条：同一件事走两条路，落到账本里的那条事件除检查点与时序外必须逐字段相同。
// 字段差一个，读账本的人就看得出这条是谁写的——「两扇门是同一扇门的两种开法」就成了空话。
const doneEvent = (cwd) => readEvents(cwd).filter((one) => one.k === "task.done").at(-1);
const bare = (ev) => {
  const { ck, at, s, ...rest } = ev;
  void ck;
  void at;
  void s;
  return JSON.parse(JSON.stringify(rest));
};

test("the same delivery lands the same fields whichever door it came through", () => {
  const viaCommand = workspace("task-same-fields-cli");
  assert.equal(boot(viaCommand, "两条路一样").status, 0);
  // 两边喂同一份输入：都在条目落地之前就先写了 a.txt，所以两边都该把它记成「开工前就脏」。
  fs.writeFileSync(path.join(viaCommand, "a.txt"), "same\n");
  assert.equal(deed(viaCommand, "task", "add", "一件事", "--criteria", '看："一件事"').status, 0);
  const one = deed(viaCommand, "task", "done", "T1", "--claim", "写了 a.txt");
  assert.equal(one.status, 0, one.stderr);

  const viaFile = workspace("task-same-fields-file");
  assert.equal(boot(viaFile, "两条路一样").status, 0);
  fs.writeFileSync(path.join(viaFile, "a.txt"), "same\n");
  // 文件路分两次交：先写新条目领号，再勾上并写交付行——与命令路的 add + done 同形。
  writePlan(viaFile, ["# 这一期要做成什么", "两条路一样", "", "## 段", "- [?] 一件事", "  标准：看：\"一件事\""].join("\n"));
  const first = deed(viaFile, "submit");
  assert.equal(first.status, 0, first.stderr);
  // 第二次整份重写：条目勾上，交付行紧跟在它下面（挂在文件末尾的交付行不属于任何一条）。
  writePlan(
    viaFile,
    ["# 这一期要做成什么", "两条路一样", "", "## 段", "- [x] T1 一件事", "  标准：看：\"一件事\"", "  交付：写了 a.txt"].join("\n"),
  );
  const two = deed(viaFile, "submit");
  assert.equal(two.status, 0, two.stderr);

  const left = bare(doneEvent(viaCommand));
  const right = bare(doneEvent(viaFile));
  assert.deepEqual(left, right, "两条路落的 task.done 要一模一样\n  命令路：" + JSON.stringify(left) + "\n  文件路：" + JSON.stringify(right));
});

// 命令不报条数是常态（node --version、ls 之类）：账本里的 tests/pass/fail 写 null，不能省掉这个键——
// 省掉之后形状校验读到 undefined，交付会被自己的校验拒掉。
test("a command that reports no counts still lands, with null in those slots", () => {
  const cwd = workspace("task-run-nocount");
  assert.equal(boot(cwd, "命令不报条数").status, 0);
  assert.equal(deed(cwd, "task", "add", "看看版本", "--criteria", '看："在"').status, 0);
  fs.writeFileSync(path.join(cwd, "a.txt"), "z\n");
  const done = deed(cwd, "task", "done", "T1", "--claim", "看了眼版本", "--run", "node --version");
  assert.equal(done.status, 0, done.stderr);
  assert.match(done.stdout, /运行 · node --version · 退出 0/u);
  const run = fold(readEvents(cwd)).sessions[0].tasks[0].evidence.at(-1).run;
  assert.equal(run.tests, null, "没有条数就写 null");
  assert.equal(run.exit, 0);
});



// 先后只在同一段里说：它不是门、不进结论，只决定印出来的顺序。
// 三种情形都要对：都没有先后（按号）、全部写过（按那个数）、混排（写过的落到它说的位置）。
test("a task can be put at a position, and the list follows", () => {
  const cwd = workspace("task-reorder");
  assert.equal(boot(cwd, "谁先做").status, 0);
  for (const title of ["一", "二", "三"]) assert.equal(deed(cwd, "task", "add", title, "--criteria", '看："' + title + '"').status, 0);
  const moved = deed(cwd, "task", "reorder", "T1", "3");
  assert.equal(moved.status, 0, moved.stderr);
  assert.match(moved.stdout, /先后 · T1 · 第 3 位/u);
  assert.match(readPlan(cwd), /- \[ \] T2[\s\S]*- \[ \] T3[\s\S]*- \[ \] T1/u, "说第 3 就落到第 3");
  const before = deed(cwd, "task", "reorder", "T3", "--before", "T2");
  assert.equal(before.status, 0, before.stderr);
  assert.match(readPlan(cwd), /- \[ \] T3[\s\S]*- \[ \] T2/u, "--before 把它挪到那一条前面");
  const outOfRange = deed(cwd, "task", "reorder", "T2", "9");
  assert.equal(outOfRange.status, 1);
  assert.match(outOfRange.stderr, /先后是 1 到 3/u, "越界要说清这一段的先后是几个");
});

// 反向的一条：我开工之前别人交过同一批文件，不代表我这次没改——那批交付在区间之外，不该算。
test("a delivery before I started does not steal the files I changed after", () => {
  const cwd = workspace("task-past-delivery");
  assert.equal(boot(cwd, "先后改同一个文件").status, 0);
  assert.equal(deed(cwd, "task", "add", "一", "--criteria", '看："一"').status, 0);
  fs.writeFileSync(path.join(cwd, "a.txt"), "one\n");
  assert.equal(deed(cwd, "task", "done", "T1", "--claim", "第一次写 a.txt").status, 0);
  assert.equal(deed(cwd, "task", "add", "二", "--criteria", '看："二"').status, 0);
  fs.writeFileSync(path.join(cwd, "a.txt"), "two\n");
  const second = deed(cwd, "task", "done", "T2", "--claim", "第二次写 a.txt");
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /a\.txt/u, "我后来又改了它，就得算我的");
  assert.ok(!/别的条目交付过/u.test(second.stdout), "上一批是历史，不是我的改动被抢")  ;
});

// 两个条目的区间会重叠：同一份改动会同时出现在两条里。第二条交付时要说清
// 「这批改动已经被别的条目交过」——不然读的人以为两条各改了一遍。
test("a delivery whose files another task already claimed says so", () => {
  const cwd = workspace("task-shared-change");
  assert.equal(boot(cwd, "同一批改动").status, 0);
  assert.equal(deed(cwd, "task", "add", "一", "--criteria", '看："一"').status, 0);
  assert.equal(deed(cwd, "task", "add", "二", "--criteria", '看："二"').status, 0);
  fs.writeFileSync(path.join(cwd, "a.txt"), "x\n");
  const first = deed(cwd, "task", "done", "T1", "--claim", "写了 a.txt");
  assert.match(first.stdout, /a\.txt/u, "第一条点名自己动的文件");
  const second = deed(cwd, "task", "done", "T2", "--claim", "只是说法");
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /已经被同段的别的条目交付过/u);
  assert.ok(!/a\.txt/u.test(second.stdout), "别再说一遍那两个文件名");
});



// 只看这一条：不写账本、不重画清单——它是查询，不是一次动作。
// 拒绝要指出下一步：已交过的、延后过的，命令路不再只说「不在未做状态」。
test("a refused delivery says what to do next", () => {
  const cwd = workspace("task-refusal-next");
  assert.equal(boot(cwd, "拒绝要说下一步").status, 0);
  assert.equal(deed(cwd, "task", "add", "一", "--criteria", '看："一"').status, 0);
  fs.writeFileSync(path.join(cwd, "a.txt"), "a\n");
  assert.equal(deed(cwd, "task", "done", "T1", "--claim", "写了 a.txt").status, 0);
  const again = deed(cwd, "task", "done", "T1", "--claim", "再交一次");
  assert.equal(again.status, 1);
  assert.match(again.stderr, /deed task undo T1/u, "已交过的：告诉人怎么撤回");
  assert.match(again.stderr, /deed diff T1/u, "并告诉人怎么看它当时动了什么");
  assert.equal(deed(cwd, "task", "add", "二", "--criteria", '看："二"').status, 0);
  assert.equal(deed(cwd, "task", "defer", "T2", "--why", "先不做").status, 0);
  const deferred = deed(cwd, "task", "done", "T2", "--claim", "硬交延后的");
  assert.equal(deferred.status, 1);
  assert.match(deferred.stderr, /deed task undo T2/u, "延后过的：先收回");
  assert.match(deferred.stderr, /deed task drop T2/u, "或者确定不做");
});

// 两条路共用同一批判定：交付行里的数与 --run 采到的对不上就拒；写「期望：命令 => 话」的要真跑一遍。
// （从前这些只在 submit 那条路上判，命令路会把它记成事实。）
test("the command route checks the claim's numbers and its expectations, like submit does", () => {
  const cwd = workspace("task-claim-numbers");
  assert.equal(boot(cwd, "数对不上就不许交").status, 0);
  assert.equal(deed(cwd, "task", "add", "写两条测试", "--criteria", '期望：node --test x.test.mjs => 2/2').status, 0);
  fs.writeFileSync(path.join(cwd, "x.test.mjs"), 'import test from "node:test";\ntest("one", () => {});\ntest("two", () => {});\n');
  const before = readEvents(cwd).length;
  const lied = deed(cwd, "task", "done", "T1", "--claim", "跑了 x.test.mjs，报 1/2 通过", "--run", "node --test x.test.mjs");
  assert.equal(lied.status, 1, "抄来的数不许交");
  assert.match(lied.stderr, /记录写着 1\/2，--run 采到的是 2\/2/u);
  assert.equal(readEvents(cwd).length, before, "拒了就是一个字都没写");
  const honest = deed(cwd, "task", "done", "T1", "--claim", "跑了 x.test.mjs，报 2/2 通过", "--run", "node --test x.test.mjs");
  assert.equal(honest.status, 0, honest.stderr);
  assert.match(honest.stdout, /2\/2 通过/u);
  // 交付行里写的那句「期望」也要真跑：跑不出来就不记。
  assert.equal(deed(cwd, "task", "add", "另一条", "--criteria", '看："在"').status, 0);
  const hollow = deed(cwd, "task", "done", "T2", "--claim", '期望：node -e "process.exit(3)" => 好的');
  assert.equal(hollow.status, 1, "说得出现象却跑不出来");
  assert.match(hollow.stderr, /期望没跑出来/u);
  const real = deed(cwd, "task", "done", "T2", "--claim", '期望：node --version => v');
  assert.equal(real.status, 0, real.stderr);
  const fact = fold(readEvents(cwd)).sessions[0].tasks.find((task) => task.id === "T2");
  assert.equal(fact.evidence.at(-1).expects.length, 1, "核过的那条期望要记进账本");
});

// 两条路落同一批事实：别人已经交过的路径不算我动过（submit 那条一直这么剥，命令路从前没剥）。
test("a delivery does not claim the paths someone else already handed in", () => {
  const cwd = workspace("task-overlap-claim");
  assert.equal(boot(cwd, "别人交过的不算我的").status, 0);
  for (const title of ["甲", "乙"]) assert.equal(deed(cwd, "task", "add", title, "--criteria", '看："' + title + '"').status, 0);
  assert.equal(deed(cwd, "claim", "T2", "--worker", "W1", "--paths", "b.txt").status, 0);
  fs.writeFileSync(path.join(cwd, "b.txt"), "b\n");
  assert.equal(deed(cwd, "deliver", "T2", "--worker", "W1", "--claim", "W1 写了 b.txt").status, 0);
  fs.writeFileSync(path.join(cwd, "a.txt"), "a\n");
  const mine = deed(cwd, "task", "done", "T1", "--claim", "写了 a.txt");
  assert.equal(mine.status, 0, mine.stderr);
  assert.match(mine.stdout, /a\.txt/u);
  assert.ok(!/b\.txt/u.test(mine.stdout), "b.txt 是 W1 交过的，不该出现在我这条交付里");
  const fact = fold(readEvents(cwd)).sessions[0].tasks.find((task) => task.id === "T1");
  assert.deepEqual(fact.evidence.at(-1).changed, ["a.txt"], "账本里也只记我自己那条");
});

test("a task can be looked at without writing anything", () => {
  const cwd = workspace("task-show");
  assert.equal(boot(cwd, "看这一条").status, 0);
  assert.equal(deed(cwd, "task", "add", "一", "--criteria", '看："一"').status, 0);
  const before = readEvents(cwd).length;
  const seen = deed(cwd, "task", "show", "T1");
  assert.equal(seen.status, 0, seen.stderr);
  assert.match(seen.stdout, /T1 · 一 · todo · S01\.1/u);
  assert.match(seen.stdout, /deed task done T1 --claim/u, "只读也要给下一步");
  assert.equal(readEvents(cwd).length, before, "查询不写账本");
  const machine = deed(cwd, "task", "show", "T1", "--json");
  const row = JSON.parse(machine.stdout.trim().split("\n").at(-1))[0];
  assert.deepEqual([row.id, row.status], ["T1", "todo"]);
  const missing = deed(cwd, "task", "show", "T99");
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /有的是 T1/u, "找不到时要说这一段有什么");
});

// 延后过的条目还得有人接走：下一步轮到它时要说「延后过、可它还没有结果」，
// 而不是照旧念「做完了敲 done」——读的人会以为它还是待做的那一条。
test("a deferred task left as the next step says it was deferred", () => {
  const cwd = workspace("task-deferred-step");
  assert.equal(boot(cwd, "延后的那一条").status, 0);
  assert.equal(deed(cwd, "task", "add", "一", "--criteria", '看："一"').status, 0);
  assert.equal(deed(cwd, "task", "add", "二", "--criteria", '看："二"').status, 0);
  fs.writeFileSync(path.join(cwd, "a.txt"), "a\n");
  assert.equal(deed(cwd, "task", "done", "T1", "--claim", "写了 a.txt").status, 0);
  assert.equal(deed(cwd, "task", "defer", "T2", "--why", "这一次不做").status, 0);
  const screen = deed(cwd, "state").stdout;
  assert.match(screen, /这一条延后过/u);
  assert.match(screen, /deed task drop T2/u, "要给出「确定不做」的那条命令");
});

test("undo, defer and drop say why, and the list is redrawn either way", () => {
  const cwd = workspace("task-moves");
  assert.equal(boot(cwd, "几件事").status, 0);
  assert.equal(deed(cwd, "task", "add", "一", "--criteria", '看："一"').status, 0);
  assert.equal(deed(cwd, "task", "add", "二", "--criteria", '看："二"').status, 0);
  const noWhy = deed(cwd, "task", "defer", "T2");
  assert.equal(noWhy.status, 1, "延后要写理由");
  assert.match(noWhy.stderr, /--why/u);
  assert.equal(deed(cwd, "task", "defer", "T2", "--why", "这一次先不做").status, 0);
  assert.equal(fold(readEvents(cwd)).sessions[0].tasks[1].status, "deferred");
  assert.equal(deed(cwd, "task", "drop", "T2", "--why", "不做了").status, 0);
  assert.equal(fold(readEvents(cwd)).sessions[0].tasks[1].status, "dropped");
  // 改标准要写理由：它是别人判你的依据，事后改等于改标准。
  const ratchet = deed(cwd, "task", "criteria", "T1", "--criteria", '看："改过"');
  assert.equal(ratchet.status, 1);
  assert.match(ratchet.stderr, /--why/u);
});

test("the command route and the file route land the same events", () => {
  const viaCommand = workspace("same-events-cli");
  const viaFile = workspace("same-events-file");
  for (const cwd of [viaCommand, viaFile]) assert.equal(boot(cwd, "同一条事实").status, 0);
  // 一条走入口（夹具的 taskAdd 打的正是 deed task add），另一条走文件。
  assert.equal(taskAdd(viaCommand, "一件事", '期望：node --version => "有"').status, 0);
  const drawn = readPlan(viaCommand);
  const moved = path.join(viaFile, ".deed", "sessions", "S01", "execute");
  fs.mkdirSync(moved, { recursive: true });
  // 文件那条路：照视图的写法手写一条（新条目写成 - [?] 标题，submit 时领号）。
  writePlan(viaFile, ["# 这一期要做成什么", "同一条事实", "", "## 段", "- [?] 一件事", '  标准：期望：node --version => "有"'].join("\n"));
  const submitted = deed(viaFile, "submit");
  assert.equal(submitted.status, 0, submitted.stderr);
  const strip = (cwd) => fold(readEvents(cwd)).sessions[0].tasks.map((one) => [one.id, one.title, one.criteria, one.status]);
  assert.deepEqual(strip(viaCommand), strip(viaFile), "两条路落到同一条条目");
});