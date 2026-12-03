import test from "node:test";
import assert from "node:assert/strict";
import { draft, parse } from "../cli/plan.mjs";
import { fold } from "../core/fold.mjs";
import { workspace } from "./support/lib.mjs";
import { deed, addTask, deliverTask } from "./support/cli.mjs";
import { append, readEvents } from "../lib/store.mjs";
import fs from "node:fs";
import path from "node:path";

const section = (lines) => lines.join("\n");

// The file is the interface: what a line means has to be readable from the line
// alone, and anything the parser does not understand has to come back as a line
// number instead of silence.
test("the plan reads the four things a line can say", () => {
  const plan = parse(
    section([
      "# 这一期要做成什么",
      "把清单做成一个文件。",
      "",
      "## 段 S01.1",
      "- [x] T1 已经交付的条目",
      "  标准：看：说得清（命令退出 0）",
      "  交付：npm test 129/129",
      "- [ ] T2 还没做的条目",
      "  标准：看：写得出（命令退出 0）",
      "- ? 新条目",
      "  标准：看：还没编号（命令退出 0）",
      "~~ T3 不做了的条目",
      "  理由：想法变了",
    ]),
  );
  assert.deepEqual(plan.problems, []);
  assert.equal(plan.goal, "把清单做成一个文件。");
  assert.deepEqual(
    plan.items.map((one) => [one.id, one.box, one.title]),
    [
      ["T1", "x", "已经交付的条目"],
      ["T2", " ", "还没做的条目"],
      [null, "?", "新条目"],
      ["T3", "~", "不做了的条目"],
    ],
  );
  assert.equal(plan.items[0].claim, "npm test 129/129");
  assert.equal(plan.items[1].criteria, "看：写得出（命令退出 0）");
  assert.equal(plan.items[3].why, "想法变了");
});

test("a line nobody can read comes back with its number", () => {
  const plan = parse(section(["# 这一期要做成什么", "一句话的目的", "", "## 段 S01.1", "- [ ] T1 一件事", "  这件说两句", "没有缩进的一句"]));
  assert.equal(plan.problems.length, 2, plan.problems.join(" / "));
  assert.match(plan.problems[0], /第 6 行/);
  assert.match(plan.problems[1], /第 7 行/);
});

test("a field written twice is a question, not the last word", () => {
  const plan = parse(section(["- [ ] T1 一件事", "  标准：看：甲（命令退出 0）", "  标准：看：乙（命令退出 0）"]));
  assert.equal(plan.problems.length, 1);
  assert.match(plan.problems[0], /写了不止一遍/);
});

test("the same task twice in one file is refused", () => {
  const plan = parse(section(["- [ ] T1 一件事", "- [x] T1 同一件事"]));
  assert.match(plan.problems.join(" "), /同一个条目标了两次：T1/);
});

test("a field that belongs to nobody is a problem of its own line", () => {
  const plan = parse(section(["  标准：看：悬空的一句（命令退出 0）"]));
  assert.match(plan.problems[0], /不属于任何条目/);
});

// The draft is what the ledger can account for; reading it back has to give the
// same facts, or the file and the ledger drift apart one round at a time.
test("reading the draft back gives the ledger the same items", () => {
  const session = {
    goal: { text: "把清单做成一个文件。" },
    segments: [{ id: "S01.1" }],
    tasks: [
      { id: "T1", segment: "S01.1", title: "已经交付", criteria: "说得清", status: "done", evidence: [{ claim: "npm test 129/129" }] },
      { id: "T2", segment: "S01.1", title: "还没做", criteria: "写得出", status: "todo", evidence: [] },
      { id: "T3", segment: "S01.1", title: "延后了", criteria: "以后", status: "deferred", deferredWhy: "等下一轮", evidence: [] },
      { id: "T4", segment: "S01.1", title: "不做了", criteria: "算了", status: "dropped", dropWhy: "想法变了", evidence: [] },
    ],
  };
  const text = draft(session);
  const back = parse(text);
  assert.deepEqual(back.problems, []);
  assert.equal(back.goal, "把清单做成一个文件。");
  // 草稿只画要动手的：还没做的那条带着完整的一行，交过的、延后、放弃的折成一行——
  // 它们的整段事实在账本上，逐条印出来只会把「还没做什么」推到几十行之外。号仍然印着。
  assert.deepEqual(back.items.map((one) => [one.id, one.box]), [["T2", " "]]);
  assert.equal(back.items[0].criteria, "写得出");
  assert.match(text, /<!-- 已完成（1 条）：[^>]*：T1 -->/);
  assert.match(text, /<!-- 撤回或放弃（2 条）：[^>]*：T3 T4 -->/);
  assert.ok(text.indexOf("<!-- 在做") < text.indexOf("T2 还没做"), "在做排在等着之前");
  assert.ok(text.indexOf("T2 还没做") < text.indexOf("<!-- 已完成"), "等着排在已完成之前");

  // 撤回一条交过的：把号写回文件就够了（标题与标准由账本说），读得出来才算真的能撤回。
  const reopened = parse(section(["# 这一期要做成什么", "把清单做成一个文件。", "", "## 段 S01.1", "- [ ] T1", "  理由：跑错了"]));
  assert.deepEqual(reopened.problems, []);
  assert.deepEqual(reopened.items.map((one) => [one.id, one.box, one.title]), [["T1", " ", ""]]);
  assert.equal(reopened.items[0].why, "跑错了");
});

test("the draft shows where a new entry will land when the open segment is waiting", () => {
  const base = {
    goal: { text: "把清单做成一个文件。" },
    segments: [{ id: "S01.1", closedAt: null }],
    tasks: [{ id: "T1", segment: "S01.1", title: "还没做", criteria: "写得出", status: "todo", evidence: [] }],
    briefs: [],
  };
  const waiting = draft({
    ...base,
    briefs: [{ scope: "segment", segment: "S01.1", answeredBy: null }],
  });
  assert.match(waiting, /## （S01\.1 在等结论，它不再收新条目：写在这里的 \? 落到下一段，submit 时才领号）/u, "占位节的名字是空的，括号里只是说明");
  assert.deepEqual(parse(waiting).problems, [], "多出来的那一节不该让清单读不懂");

  const settled = draft({
    ...base,
    briefs: [{ scope: "segment", segment: "S01.1", answeredBy: "R1" }],
  });
  assert.doesNotMatch(settled, /## （/u, "这一段收得了活，就没有下一段可指");

  const shut = draft({ ...base, segments: [{ id: "S01.1", closedAt: "2026-11-24T00:00:00.000Z" }], briefs: [] });
  assert.match(shut, /## （这一段的活都结束了：写在这里的 \? 会开下一段）/u);
});

// 节头说"这是哪一段"：写了段号的对上那一段，没写的节 submit 领号。
test("a section says which segment it is, and an unnamed one asks for a number", () => {
  const plan = parse(
    section([
      "# 这一期要做成什么",
      "分开排。",
      "",
      "## 段 S01.1",
      "- ? 甲",
      "  标准：看：x（命令退出 0）",
      "",
      "## 段",
      "- ? 乙",
      "  标准：看：y（命令退出 0）",
    ]),
  );
  assert.equal(plan.problems.length, 0);
  assert.deepEqual(plan.sections.map((one) => one.title), ["S01.1", ""]);
  assert.deepEqual(plan.items.map((item) => item.sectionTitle), ["S01.1", ""], "条目知道自己在哪一节");
});


// 已关闭的段不再常驻：它们的事实全在账本里，草稿上只留一行数。
// 常驻的只有"还要动手的那几段"，份文件才值得被人读。
test("a closed segment is one line of history, not a pile of rows", () => {
  const session = {
    goal: { text: "把清单做成一个文件。" },
    segments: [
      { id: "S01.1", closedAt: "2026-11-01T00:00:00.000Z" },
      { id: "S01.2", closedAt: null },
    ],
    tasks: [
      { id: "T1", segment: "S01.1", title: "判过的活", criteria: "做完了", status: "done", evidence: [{ claim: "跑过" }] },
      { id: "T2", segment: "S01.2", title: "正在做", criteria: "还要做", status: "todo", evidence: [] },
    ],
  };
  const text = draft(session);
  assert.doesNotMatch(text, /T1 判过的活/u, "已关闭段里的条目不再逐条画出来");
  assert.match(text, /最近封存 · S01\.1/u, "最近封存的那一段还带着条目号");
  assert.match(text, /T1/u, "带着的是号，不是那一行标题");
  assert.doesNotMatch(text, /更早封存/u, "只有一段封存过：不必印更早那一行");
  assert.match(text, /T2 正在做/u);
  // 读回来只有开着的那些：文件里没有的东西，不该被当成"少了"。
  assert.deepEqual(parse(text).items.map((one) => one.id), ["T2"]);
});

// 说明是注释：解析器整段跳过它，它里面也不写任何像真条目的字样。
test("the legend is a comment, and reading it back yields no items", () => {
  const text = draft({ goal: { text: "一件事。" }, segments: [{ id: "S01.1", closedAt: null }], tasks: [] });
  assert.match(text, /<!-- 这份文件就是这一期的清单/u);
  assert.ok(text.indexOf("-->") > text.indexOf("<!--"), "说明要真的闭合");
  assert.doesNotMatch(text, /T\d/, "说明里不出现条目号：否则按行改文件的脚本会改错行");
  assert.deepEqual(parse(text).items, []);
});

// 旧写法照读：以前新条目写 "- ? 标题"、放弃写 "~~ T1 标题"。
test("the two shapes the draft no longer prints are still read", () => {
  const plan = parse(section(["- ? 新条目", "  标准：看：甲（命令退出 0）", "~~ T3 放弃的", "  理由：不做了"]));
  assert.deepEqual(plan.items.map((one) => [one.id, one.box]), [[null, "?"], ["T3", "~"]]);
  assert.equal(plan.problems.length, 0);
});

// 排好的下一段还没轮到：清单里那一节要说清现在收活的是谁，人别把活往那里放。
test("a queued segment in the draft says who is taking work now", () => {
  const cwd = workspace("plan-queued-line");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "写文档", "读完能上手");
  // 这一段还开着，下一条活本该仍落它：清单却把 S01.2 排在后面。
  append(cwd, { k: "segment.plan", segment: "S01.2", at: new Date().toISOString(), v: 36 });
  const one = fold(readEvents(cwd)).sessions.at(-1);
  const text = draft(one);
  assert.match(
    text,
    /<!-- 段 S01\.2 还没轮到：现在收活的是 S01\.1，它关闭之后才轮到这一段 -->/u,
    "排队的段要说清谁在收活",
  );
});

// 清单预排的段即使一条条目都没有，也得印出来：它是「排了、还没往里放」，不是「没有内容」。
// 不印它，人看不见这一段；submit 会把下一件活开进新的一段，那一段就永远开着——
// 账本里没有任何一条事件能把它关掉，最后挡住期审与签收。
test("a pre-arranged segment with no items is still shown, and takes the next one", () => {
  const cwd = workspace("plan-empty-segment");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "写文档", "读完能上手");
  deliverTask(cwd, "T1", "写了：读完能上手", { file: "docs/a.md" });
  // 交付之后活都有着落，S01.1 自己关了；清单排下一段：账本上有一条 segment.plan，但这一段还没有条目。
  append(cwd, { k: "segment.plan", segment: "S01.2", at: new Date().toISOString(), v: 36 });
  const one = fold(readEvents(cwd)).sessions.at(-1);
  const text = draft(one);
  assert.match(text, /## 段 S01\.2/u, "排好的空段也要印出来，人才看得见它");

  // 人在这一节里写一条新的，submit 之后它落在这个段里，而不是另开一段。
  const file = path.join(cwd, ".deed", "plan.md");
  fs.writeFileSync(file, text + "\n- [?] T2 下一件事\n  标准：看：做成了（命令退出 0）\n", "utf8");
  const run = deed(cwd, "submit");
  assert.equal(run.status, 0, run.stderr);
  const after = fold(readEvents(cwd)).sessions.at(-1);
  const home = after.tasks.find((task) => task.id === "T2");
  assert.equal(home.segment, "S01.2", "新条目落进排好的那一段");
  assert.deepEqual(after.segments.map((seg) => seg.id), ["S01.1", "S01.2"], "没有多开出 S01.3");

  // 手写一份没写段号的一节（## 段 后面空着）：那一条落进「现在收活的那一段」，
  // 不是另开一段。这里判的正是 prologue 的 take——它必须和 takingSegment 同一个答案。
  const loose = "## 段\n\n- [ ] T2 下一件事\n  标准：看：做成了（命令退出 0）\n- [?] T3 空标题里的一条\n  标准：看：也能跑（命令退出 0）\n";
  fs.writeFileSync(file, loose, "utf8");
  const second = deed(cwd, "submit");
  assert.equal(second.status, 0, second.stderr);
  const final = fold(readEvents(cwd)).sessions.at(-1);
  assert.equal(final.tasks.find((task) => task.id === "T3").segment, "S01.2", "空标题的那一条落进收活的段");
  assert.deepEqual(final.segments.map((seg) => seg.id), ["S01.1", "S01.2"], "还是没有多开段");
});

// 目标句是会话的脊梁：清单第一行与 deed goal 写的是同一条事实，读的地方只有一处；
// 同一句再写一遍不记账（改写留痕是为了看轨迹，不是为了看重复）。
test("a session's goal has one fact and two doors", () => {
  const cwd = workspace("goal-doors");
  deed(cwd, "init", "--said", "开始");
  const file = path.join(cwd, ".deed", "plan.md");
  fs.writeFileSync(file, "# 这一期要做成什么\n把清单写成一句话\n\n- [?] T1 写第一条\n  标准：看：写成了（第 1 行）\n", "utf8");
  assert.equal(deed(cwd, "submit").status, 0);
  assert.match(deed(cwd, "brief").stdout, /目标 · 把清单写成一句话/u, "清单第一行就是目标句");
  assert.equal(deed(cwd, "goal", "从命令改这一句").status, 0);
  assert.match(deed(cwd, "brief").stdout, /目标 · 从命令改这一句/u, "命令改的是同一条事实");
  const said = deed(cwd, "goal", "从命令改这一句");
  assert.match(said.stdout, /还是这一句/u, "同一句再写一遍不记账");
  const home = fold(readEvents(cwd)).sessions.at(-1);
  assert.equal(home.goal.text, "从命令改这一句");
  assert.equal(home.goals.length, 1, "只有改写过的上一次留在历史里");
});
