import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { launchSync } from "../lib/proc.mjs";
import { createHash } from "node:crypto";
import { workspace } from "./support/lib.mjs";
import { runLine } from "../lib/version.mjs";
import { readEvents } from "../lib/store.mjs";
import { fold } from "../core/fold.mjs";
import { EVENT_VERSION, validateEvent } from "../core/events/index.mjs";
import { panelRecord, buildNow, watchedFiles, readPanel } from "../lib/panel.mjs";
import { projectId, readHub } from "../lib/projects.mjs";
import { applyGate } from "../board/gates.mjs";
import { gatesOf } from "../core/policy/gates.mjs";
import {
  CLI, OFF, deed, later, gate, judgeAll, judgeHere, signHere, judged, kinds, briefs, proof,
  writeLines, planFile, writePlan, readPlan,
  addTask, deliverTask, undoDelivery, dropTask, boot,
} from "./support/cli.mjs";


test("doctor keeps saying it until the workspace tells its agents where to ask", () => {
  const cwd = workspace("doctor-words");
  boot(cwd, "开始");
  assert.match(deed(cwd, "check", "--ledger").stdout, /接入 · 这个工作区没有 AGENTS\.md/);
  fs.writeFileSync(path.join(cwd, "AGENTS.md"), "# 管理\n\n下一步看 `deed state`。\n");
  const told = deed(cwd, "check", "--ledger");
  assert.equal(told.status, 0);
  assert.match(told.stdout, /账本干净/);
  assert.doesNotMatch(told.stdout, /接入 · /, "已经写清楚了就别再念，否则这句提示会变成噪音");
});






test("doctor names the line that broke the ledger and the only repair it allows", () => {
  const cwd = workspace("ledger");
  boot(cwd, "开始");
  assert.match(deed(cwd, "check", "--ledger").stdout, /账本干净/);
  const dir = path.join(cwd, ".deed", "ledger", "global");
  const file = fs.readdirSync(dir).find((one) => one.endsWith(".jsonl"));
  const written = fs.readFileSync(path.join(dir, file), "utf8").split("\n").filter(Boolean).length;
  fs.appendFileSync(path.join(dir, file), "{ oh no\n");
  const broken = deed(cwd, "check", "--ledger");
  assert.equal(broken.status, 1);
  assert.match(broken.stdout, new RegExp("账本坏了 · .* 第 " + (written + 1) + " 行"));
  assert.match(broken.stdout, /移到 .deed\/ledger\/rejected/);
});


test("a config.json saved with a BOM reads the same as one without", () => {
  // 记事本存 UTF-8 会带 BOM；这个文件本来就是给人改的，编码不该变成"审查设置 JSON 坏了"。
  const cwd = workspace("config-bom");
  assert.equal(boot(cwd, "开始").status, 0);
  const configFile = path.join(cwd, ".deed", "config.json");
  fs.writeFileSync(configFile, "\uFEFF" + fs.readFileSync(configFile, "utf8"));
  const state = deed(cwd, "state");
  assert.equal(state.status, 0);
  assert.doesNotMatch(state.stdout, /设置 文件与账本不一致/);
  assert.equal(deed(cwd, "check", "--ledger").status, 0, "带 BOM 的那份照样读得动");
});








// 现挑一格能占的空号：并发的另一次跑、或机器上真在跑的面板，都不该让这一条红。
const emptyPort = () =>
  new Promise((ok) => {
    const probe = net.createServer(() => {});
    probe.once("error", () => ok(0));
    probe.listen(0, "127.0.0.1", () => {
      const port = probe.address().port;
      probe.close(() => ok(port));
    });
  });


// 面板不是「一个工作区一个进程」了：一格端口服务所有已登记项目（board/hub.mjs 一直是多项目的），
// deed panel 只做两件事——把这个工作区登记进名单、确认那一格站着——再给它自己的入口地址。
// 这三条用例验的是这件事：同一格、两份入口、不另开第二个进程；号被占着时说清是谁；不问就不起。
test("one entry serves every registered project on one port, and asking again adds no second process", async () => {
  const home = workspace("hub-home-one");
  const a = workspace("hub-entry-a");
  const b = workspace("hub-entry-b");
  const port = await emptyPort();
  const env = { ...process.env, DEED_HUB_HOME: home, DEED_HUB_PORT: String(port) };
  delete env.DEED_NO_PANEL;
  // 子进程与这一份用例读的是同一张名单：断言里的 readHub 也要看这个目录。
  const prevHome = process.env.DEED_HUB_HOME;
  process.env.DEED_HUB_HOME = home;
  const run = (cwd, ...args) => launchSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env });
  try {
    assert.equal(run(a, "init").status, 0);
    run(a, "open", "--goal", "第一份");
    assert.equal(run(b, "init").status, 0);
    run(b, "open", "--goal", "第二份");
    const one = run(a, "panel");
    assert.equal(one.status, 0, one.stderr);
    assert.equal(Number(one.stdout.match(/127\.0\.0\.1:(\d+)/)[1]), port, "入口就开在这一格");
    assert.match(one.stdout, new RegExp("/p/" + projectId(a) + "/"), "这一份工作区有自己的入口");
    const two = run(b, "panel");
    assert.equal(two.status, 0, two.stderr);
    assert.equal(Number(two.stdout.match(/127\.0\.0\.1:(\d+)/)[1]), port, "还是那一格，没有第二个进程");
    assert.match(two.stdout, new RegExp("/p/" + projectId(b) + "/"), "第二份只多一条 /p/<id>/");
    assert.deepEqual(readHub().projects.map((one) => one.id).sort(), [projectId(a), projectId(b)].sort(), "名单里两份都在");
    const first = readHub().runtime?.pid;
    const again = run(b, "panel", "--restart");
    assert.equal(again.status, 0, again.stderr);
    assert.equal(Number(again.stdout.match(/127\.0\.0\.1:(\d+)/)[1]), port, "换代之后号不变");
    assert.notEqual(readHub().runtime?.pid, first, "换了一代进程");
  } finally {
    run(a, "panel", "--stop");
    if (prevHome === undefined) delete process.env.DEED_HUB_HOME;
    else process.env.DEED_HUB_HOME = prevHome;
  }
});

test("a taken port is named instead of opening a second entry", async () => {
  const home = workspace("hub-home-taken");
  const cwd = workspace("hub-entry-taken");
  const base = await emptyPort();
  const held = net.createServer(() => {});
  const listen = () => new Promise((ok) => held.listen(base, "127.0.0.1", ok));
  const give = () => new Promise((ok) => held.close(() => ok()));
  const env = { ...process.env, DEED_HUB_HOME: home, DEED_HUB_PORT: String(base) };
  delete env.DEED_NO_PANEL;
  const prevHome = process.env.DEED_HUB_HOME;
  process.env.DEED_HUB_HOME = home;
  const run = (...args) => launchSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env });
  try {
    assert.equal(run("init").status, 0);
    run("open", "--goal", "起点");
    await listen();
    const taken = run("panel");
    assert.equal(taken.status, 1, "号被占着就拒绝，不换号");
    assert.match(taken.stdout + taken.stderr, new RegExp("端口 " + base + " 被别的程序占着"), "占着就说清是谁占着");
    await give();
    const again = run("panel");
    assert.equal(again.status, 0, again.stderr);
    assert.equal(Number(again.stdout.match(/127\.0\.0\.1:(\d+)/)[1]), base, "号让出来之后就在这一格上起来");
  } finally {
    run("panel", "--stop");
    if (held.listening) await give();
    if (prevHome === undefined) delete process.env.DEED_HUB_HOME;
    else process.env.DEED_HUB_HOME = prevHome;
  }
});

// 默认就不起：开发 deed 的时候，一条命令同时拉起一个常驻入口是净负担。
test("no entry comes up unless it is asked for", async () => {
  const home = workspace("hub-home-manual");
  const cwd = workspace("hub-entry-manual");
  const env = { ...process.env, DEED_HUB_HOME: home, DEED_HUB_PORT: String(await emptyPort()) };
  delete env.DEED_NO_PANEL;
  delete env.DEED_PANEL;
  const prevHome = process.env.DEED_HUB_HOME;
  process.env.DEED_HUB_HOME = home;
  const run = (...args) => launchSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env });
  assert.equal(run("init").status, 0);
  run("open", "--goal", "起点");
  const said = run("say", "--from", "dsh:t:3", "随手一条命令");
  assert.equal(said.status, 0, said.stderr);
  assert.doesNotMatch(said.stdout, /入口 · /, "没要过就不许自己起");
  assert.deepEqual(readHub().projects, [], "连登记都不该有：问过才登记");
  const asked = run("panel");
  assert.equal(asked.status, 0, asked.stderr);
  assert.match(asked.stdout, /127\.0\.0\.1:\d+/, "deed panel 手动一按就起来");
  run("panel", "--stop");
  if (prevHome === undefined) delete process.env.DEED_HUB_HOME;
  else process.env.DEED_HUB_HOME = prevHome;
});

// 环境开关不再决定面板：面板只手动起，DEED_PANEL=1 也不会让命令同时拉起它。
test("no environment switch starts a panel", () => {
  const cwd = workspace("panel-off");
  const env = { ...process.env, DEED_PANEL: "1", DEED_NO_PANEL: "1" };
  const run = (...args) => launchSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env });
  assert.equal(run("init").status, 0);
  run("open", "--goal", "起点");
  const said = run("state");
  assert.doesNotMatch(said.stdout, /面板 · /, "环境开关不该拉起面板");
  assert.equal(readPanel(cwd), null);
});


// 先做后记：文件在条目被记下之前就写好了，那条条目记的是既成事实。
// doctor 只报事实，不算坏账。




test("a panel is replaced when any module it loaded changes, not only its own files", () => {
  // 进程把模块装进内存：改了 core/fold.mjs 之后，旧进程手里的还是旧判断，
  // 页面上会印一段命令行根本不认的段号。指纹要盖住它加载过的每一份。
  const pkg = path.join(import.meta.dirname, "..");
  const listed = watchedFiles();
  for (const one of ["board/render/parts.mjs", "board/serve.mjs", "core/fold.mjs", "core/policy/review/stands.mjs", "lib/store.mjs"]) {
    assert.ok(listed.includes(one), "指纹要盖住 " + one);
  }
  const stale = createHash("sha256");
  for (const one of ["board/render/parts.mjs", "board/serve.mjs", "lib/panel.mjs"]) {
    stale.update(one + "\n");
    stale.update(fs.readFileSync(path.join(pkg, one)));
  }
  assert.notEqual(buildNow(), stale.digest("hex").slice(0, 16), "只盖面板自己那三份，等于改了 core 也不换进程");
});


test("init refuses to overwrite a workspace that is already bound", () => {
  const cwd = workspace("rebind");
  boot(cwd, "开始");
  const again = deed(cwd, "init");
  assert.equal(again.status, 0);
  assert.match(again.stdout, /已接入 deed/);
  assert.match(again.stdout, /deed panel/, "已经接过的也要说一次剩下的可选项");
  assert.equal(kinds(cwd).length, 4, "首次 init 记两格设置（门、端口），open 记开档与目标句；再 init 不落新行");
});


test("init --print-agents hands over the rules without writing into the workspace", () => {
  const cwd = workspace("print-agents");
  const said = deed(cwd, "init", "--print-agents");
  assert.equal(said.status, 0);
  assert.match(said.stdout, /deed state/, "那段里得点名查下一步的命令");
  assert.doesNotMatch(said.stdout, /deed say/, "原文由钩子来，规则里不再教 agent 记轮次");
  assert.equal(fs.existsSync(path.join(cwd, ".deed")), false, "只打印，不建账本");
  assert.equal(fs.existsSync(path.join(cwd, "AGENTS.md")), false, "规则归属人，deed 不替它写文件");
});


// 一期要做成什么：写在清单第一行，可改，账本留每一次；签收核对与签收都拿它当尺子。
test("a period says what it is for in the first line of the plan, and the sentence can change", () => {
  const cwd = workspace("goal-set");
  deed(cwd, "init");
  deed(cwd, "open");
  // 只改第一行下面的那句：条目本身还在文件里，改目的不该动清单。
  const aim = (text) => {
    const lines = readPlan(cwd).split("\n");
    lines[1] = text;
    writePlan(cwd, lines.join("\n"));
  };
  writePlan(cwd, ["# 这一期要做成什么", "把面板做到直接看懂", "", "- ? 把面板做完", "  标准：看：直接能看懂（命令退出 0）"].join("\n"));
  const first = deed(cwd, "submit");
  assert.equal(first.status, 0, first.stderr);
  assert.equal(kinds(cwd).filter((one) => one === "goal.set").length, 1, "第一行的目的随清单记账");
  assert.match(deed(cwd, "state").stdout, /目的 · 把面板做到直接看懂/);

  // 改一句也是账本上的一次：旧的那句留在历史里，不是被覆盖。
  aim("这一期只把面板做完");
  assert.equal(deed(cwd, "submit").status, 0);
  assert.equal(kinds(cwd).filter((one) => one === "goal.set").length, 2);
  const session = fold(readEvents(cwd)).sessions[0];
  assert.equal(session.goal.text, "这一期只把面板做完");
  assert.equal(session.goals.length, 1, "旧的那句留着");

  // 清空第一行抹不掉目的：账本只追加，要改就再写一句（清空只是清单上没写字）。
  aim("");
  writePlan(cwd, readPlan(cwd).replace("  标准：看：直接能看懂（命令退出 0）", "  标准：看：直接能看懂（命令退出 0）\n\n- ? 再写一句\n  标准：看：说清（命令退出 0）"));
  assert.equal(deed(cwd, "submit").status, 0);
  assert.equal(fold(readEvents(cwd)).sessions[0].goal.text, "这一期只把面板做完");
});


// 4 MB 以上没称重的文件以前直接跳过：只声明文档的交付能把它盖过去，段还判"免审"。
test("a file too large to weigh still counts as a change", () => {
  const cwd = workspace("unweighed");
  boot(cwd, "开始");
  addTask(cwd, "写文档", "读完能上手", "--files", "docs/a.md");
  fs.mkdirSync(path.join(cwd, "docs"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "docs", "a.md"), "# a\n");
  fs.mkdirSync(path.join(cwd, "src"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "src", "fixture.bin"), Buffer.alloc(4_000_001));
  assert.equal(deliverTask(cwd, "T1", "文档写完了").status, 0, "交付本身不被挡");
  const delivery = readEvents(cwd).find((one) => one.k === "task.done");
  assert.ok(delivery.changed.includes("src/fixture.bin"), "没称重的文件也是改动：" + delivery.changed);
  assert.match(deed(cwd, "state").stdout, /已交付|接收交付|src\/fixture\.bin/u, "大文件照样算改动，段的状态照常印");
});



// The slip the review found: an action that fold refuses must leave nothing behind.
test("a refused action never reaches the ledger, and the workspace keeps working", () => {
  const cwd = workspace("refused");
  boot(cwd, "开始");
  addTask(cwd, "写文档", "读完能上手", "--files", "docs/a.md");
  deliverTask(cwd, "T1", "一次");
  const before = readEvents(cwd).length;
  const beforeText = readPlan(cwd);
  writePlan(cwd, beforeText.replace(/\s*$/u, "\n") + "\n~~ T9 不存在的条目\n  理由：手滑\n");
  const unknown = deed(cwd, "submit");
  writePlan(cwd, beforeText);
  assert.equal(unknown.status, 1, "点名不存在的条目要被拒");
  assert.match(unknown.stderr, /没有这条|账本里没有|T9/u);
  assert.equal(readEvents(cwd).length, before, "被拒的动作一个字节也没写进去");
  // 交完最后一条，这一段由活自己关上（D54）：再往那一条上写一版，账本要拒。
  assert.equal(fold(readEvents(cwd)).sessions[0].segments[0].closedAt !== null, true, "交完就关了");
  const afterClose = readEvents(cwd).length;
  const sealed = deliverTask(cwd, "T1", "关过之后又改", { keep: true });
  // 段关了、账本不回溯：这一句不被当成新的一次交付——账本一个字都不写，清单按账本重画，
  // 并说清这一句和账本那句不同（要真再交一版得先撤回，而冻结的段连撤回都不收）。
  assert.equal(sealed.status, 0, sealed.stderr);
  assert.match(sealed.stdout + sealed.stderr, /按账本重画|按已交付算/u);
  assert.equal(readEvents(cwd).length, afterClose, "账本一个字都没多");
  assert.equal(deed(cwd, "state").status, 0, "工作区没被写坏");
  assert.equal(deed(cwd, "check", "--ledger").status, 0);
});

// plan 只剩一件事：还没有清单时写一份。看内容读文件，语法印在文件头部——
// 所以 --print／--format／--force 都不在了，敲它们会被当成拼错的开关拒掉。
test("plan writes the file once, and nothing has to be printed or forced", () => {
  const cwd = workspace("plan-one-job");
  boot(cwd, "开始");
  const first = deed(cwd, "plan");
  assert.equal(first.status, 0);
  assert.match(first.stdout, /编辑清单后运行 deed submit/u);
  const second = deed(cwd, "plan");
  assert.equal(second.status, 1, "已经在的那份不再重写：改它就行");
  assert.match(second.stderr, /直接编辑它/u);
  for (const flag of ["--print", "--format", "--force"]) {
    const gone = deed(cwd, "plan", flag);
    assert.equal(gone.status, 1, flag + " 已经不在这个动词上");
    assert.match(gone.stderr, /不认/u);
  }
});

test("a new session cannot open a segment before it has a goal", () => {
  const cwd = workspace("no-goal-gate");
  assert.equal(deed(cwd, "init").status, 0);
  assert.equal(deed(cwd, "open").status, 0);
  const state = deed(cwd, "state");
  assert.match(state.stdout, /写目标/u);
  const plan = deed(cwd, "plan");
  assert.equal(plan.status, 0, "清单草稿可以写");
  writePlan(cwd, ["# 这一期要做成什么", "", "## 段", "- ? 做一条", "  标准：看：做完了（命令退出 0）", ""].join("\n"));
  const submit = deed(cwd, "submit");
  assert.equal(submit.status, 1, "目标没成立，提交被挡");
  assert.match(submit.stderr, /先写目标/u);
  assert.equal(deed(cwd, "goal", "把这件事做完").status, 0);
  assert.equal(deed(cwd, "submit").status, 0, "目标成立后清单才写进账本");
  assert.ok(fs.existsSync(path.join(cwd, ".deed", "sessions", "S01", "discuss", "notes.md")), "目标成立时速记出现");
  // 可空着的那几项不在默认那一屏上催：它们不进"下一步"，一屏只放要动手的东西。
  const shown = deed(cwd, "state").stdout;
  assert.doesNotMatch(shown, /速记|计划 · 未写/u, "默认那一屏不催可空着的那几项");
  const full = deed(cwd, "state", "--full").stdout;
  assert.match(full, /速记 · 空（没有讨论记录）/u, "只有标题的速记不能冒充讨论记录（--full 里看得见）");
  assert.match(full, /计划 · 未写（可选）/u, "计划没写要在 --full 里看得见");
  fs.appendFileSync(path.join(cwd, ".deed", "sessions", "S01", "discuss", "notes.md"), "一句讨论\n");
  assert.doesNotMatch(deed(cwd, "state", "--full").stdout, /速记 · 空/u, "速记有内容就不再报空");
});

// 被拒的动作不进账本（那是原则），但"这个面好不好用"要靠数回答：
// 每一次拒绝在 .deed/tmp 里留一行，账本上一个字都不多。
test("a refusal leaves no ledger line, and no side record either", () => {
  const cwd = workspace("refusal-count");
  boot(cwd, "开始");
  const before = readEvents(cwd).length;
  const refused = deed(cwd, "claim", "T9", "--paths", "a.txt");
  assert.equal(refused.status, 1, "账本里没有 T9：这条一定被拒");
  assert.equal(readEvents(cwd).length, before, "账本一个字都没多");
  assert.equal(fs.existsSync(path.join(cwd, ".deed", "debug")), false, "被拒就是被拒，不留观察行");
});

// T93：一期的目的是签收的尺子。单段的期只有一次审，不该天天催「还没有」；
// 多段的期才把它按尺子的名字印出来，缺席也只在真要用的地方说（期审退场后名字是「整期的目的」）。
test("the goal line shows up as a ruler only when a period has more than one segment", () => {
  const cwd = workspace("goal-ruler");
  deed(cwd, "init");
  deed(cwd, "open");
  // 目标先成立，才能开段。
  assert.equal(deed(cwd, "goal", "写一句").status, 0);
  addTask(cwd, "只做一条", "跑得通");
  const one = deed(cwd, "state").stdout;
  // 目的有两个入口：清单第一行与 deed goal。这一条只核对后者能写、且与前者同源。
  assert.equal(deed(cwd, "goal", "写一句").status, 0, "deed goal 是活的入口");
  assert.match(deed(cwd, "state").stdout, /目的 · 写一句/u, "deed goal 写下的目标句在 state 里看");
  assert.doesNotMatch(one, /目的 · 还没有/, "单段不催目的");
  assert.doesNotMatch(one, /整期的目的/, "单段不把它当尺子");
  // 单段、目标已写：照常印出来，但不改名字。
  const single = deed(cwd, "state").stdout;
  assert.match(single, /目的 · 写一句/u);
  assert.doesNotMatch(single, /整期的目的/u);
  // 多段：印成尺子。
  const more = readPlan(cwd) + "\n## 段\n- [?] 下一段的活\n  标准：看：跑得通（命令退出 0）\n";
  writePlan(cwd, more);
  assert.equal(deed(cwd, "submit").status, 0);
  const multi = deed(cwd, "state").stdout;
  assert.match(multi, /整期的目的 · 写一句/u, "多段才按尺子的名字印");
});

// 名字：开一期时只有编号顶着，`deed session --name "…"` 之后列表与标题都按名字走；旧名留在账本里。
test("a period has a name, and the number stands in until it does", () => {
  const cwd = workspace("state-name");
  boot(cwd, "开始");
  assert.match(deed(cwd, "session", "--name", "").stdout, /还没有名字/u, "没有名字时说清还没有");
  assert.equal(deed(cwd, "session", "--name", "第一件事").status, 0);
  assert.match(deed(cwd, "state").stdout, /档案 S01 · 第一件事 ·/u, "状态那一行按名字印");
  assert.equal(deed(cwd, "session", "--name", "第二件事").status, 0);
  const one = fold(readEvents(cwd)).sessions.at(-1);
  assert.equal(one.name.text, "第二件事");
  assert.deepEqual(one.names.map((it) => it.text), ["第一件事"], "旧名留在账本里");
  assert.match(deed(cwd, "session", "--name", "第二件事").stdout, /还是这一个/u, "同一句再写一遍不记账");
});

// 备忘：装不进本会话的东西先记着，只在开新会话那一刻提一次——别的时候一律不出声（D69）。
test("a memo holds what does not belong here, and is mentioned once when a period opens", () => {
  const cwd = workspace("memo-box");
  deed(cwd, "memo", "装不进这件事的一条");
  deed(cwd, "memo", "第二条");
  assert.match(deed(cwd, "memo").stdout, /备忘 · 2 条/u);
  const opened = boot(cwd, "开始");
  assert.match(opened.stdout, /备忘 · 还有 2 条/u, "开新会话那一刻提一次");
  const later = deed(cwd, "say", "这一句属于这一期");
  assert.doesNotMatch(later.stdout, /备忘/u, "同一期里再说话不提备忘");
  assert.match(deed(cwd, "memo", "--clear").stdout, /已清空/u);
  assert.match(deed(cwd, "memo").stdout, /备忘 · 0 条/u);
});

// 档案库的直接：活跃、等签收、归档三段，界线是算出来的（D76）。
test("the archive lists what is live, what waits for a signature, and what is filed", () => {
  const cwd = workspace("sessions-list");
  boot(cwd, "开始");
  const start = deed(cwd, "session").stdout;
  assert.match(start, /活跃 · 1/u);
  assert.match(start, /等签收 · 0/u);
  assert.match(start, /归档 · 0/u);
  addTask(cwd, "一条活", "跑得通");
  deliverTask(cwd, "T1", "真的做了");
  const done = deed(cwd, "session").stdout;
  assert.match(done, /活跃 · 0/u, "活做完、段自己关了：它不再活跃");
  assert.match(done, /等签收 · 1/u, "一条不剩就是等签收");
});

// 自跑最容易白忙的一种：改完代码、敲的却还是 PATH 上装的那一份（版本号一样、行为不一样）。
// 这一行只说事实：代码在哪、和这个工作树是不是同一份。
test("state says which copy of deed is running", () => {
  const here = path.resolve(import.meta.dirname, "..");
  assert.match(runLine({ code: here, root: here }), /这个工作树里的那一份/u, "同一份时直说");
  assert.match(runLine({ code: here, root: workspace("which-copy-other") }), /运行 · deed \S+/u);
  const cwd = workspace("which-copy");
  assert.equal(deed(cwd, "init").status, 0);
  const out = deed(cwd, "state");
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /^运行 · deed \S+/mu, "state 一开头就说这一句");
});

// 两个号分开说：入口服务所有登记项目，预览号只属于「这一份账本单独预览」。
// 从前 hub.json 记着 7317、config.board.port 也是 7317，同一屏里两个 7317 指的是两层。
test("state names the preview port apart from the entry port", () => {
  const cwd = workspace("preview-port");
  assert.equal(deed(cwd, "init", "--port", "7471").status, 0);
  assert.equal(deed(cwd, "open", "--goal", "两个号分开说").status, 0);
  const out = deed(cwd, "state", "--full");
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /预览号 7471（deed serve/u, "预览号自己一个名字");
});
