// 讨论域：原文（turn）与议题（topic）。要点那一层撤掉了（它是习惯，不是门）；
// 旧账本里的 point.add 仍按当时那版读，所以 reducer 与校验都留着。
import test from "node:test";
import assert from "node:assert/strict";
import { fold } from "../core/fold.mjs";
import { EVENT_VERSION, validateEvent } from "../core/events/index.mjs";
import { signBlockers } from "../core/policy/sign/blockers.mjs";
import { nextAction } from "../core/policy/step.mjs";
import { applyGate } from "../board/gates.mjs";
import { gatesOf } from "../core/policy/gates.mjs";
import { renderBoard } from "../board/render/index.mjs";
import { append, readEvents } from "../lib/store.mjs";
import { workspace } from "./support/lib.mjs";
import { deed , boot} from "./support/cli.mjs";

const T = (n) => new Date(Date.UTC(2026, 10, 27, 10, n)).toISOString();
const V = EVENT_VERSION;
const turn = (n, said) => ({ v: 1, at: T(n), k: "turn", s: null, who: "user", said });
const point = (n, id, text, topic = null, replaces = null) => ({ v: V, at: T(n), k: "point.add", s: null, id, text, topic, ...(replaces ? { replaces } : {}) });
const create = (n, id, title, points, body, replaces) => ({ v: V, at: T(n), k: "topic.create", s: null, id, title, points, body, by: "agent:claude", ...(replaces ? { replaces } : {}) });
const establish = (n, id) => ({ v: V, at: T(n), k: "topic.establish", s: null, id, body: "成文", points: [], by: "user", via: "panel" });
const release = (n, id) => ({ v: V, at: T(n), k: "topic.release", s: null, id, by: "user", via: "panel" });
const aim = (n, text) => ({ v: V, at: T(n), k: "goal.set", s: null, text, by: "agent" });

test("points have no state; establishment absorbs them without deleting a line", () => {
  const events = [turn(1, "聊讨论"), point(2, "P1", "原文归系统"), point(3, "P2", "要点无状态"),
    create(4, "I1", "三层", ["P1", "P2"], "原文→要点→议题"),
    establish(5, "I1"), release(6, "I1")];
  const doc = fold(events);
  const s = doc.sessions[0];
  assert.equal(s.points.length, 2, "账本只追加：两条要点都在");
  assert.deepEqual(s.points.map((p) => p.absorbedBy), ["I1", "I1"], "收编是盖标记，不是删除");
  assert.deepEqual(s.topics[0].points, ["P1", "P2"]);
  assert.equal(s.topics[0].state, "released");
  assert.equal(s.topics[0].establishedBy, "user");
  assert.equal(s.topics[0].releasedBy, "user");
});

test("a topic needs both confirmations, in order, and cannot take the same point twice", () => {
  const head = [turn(1, "聊"), point(2, "P1", "一句"), create(3, "I1", "题", ["P1"], "正文")];
  assert.throws(() => fold([...head, release(4, "I1")]), /还没成立/);
  assert.throws(() => fold([...head, establish(4, "I1"), establish(5, "I1")]), /已经成立/);
  assert.throws(() => fold([...head, create(5, "I1", "又一遍", ["P1"], "正文")]), /已经有 I1/);
  assert.throws(() => fold([turn(1, "聊"), create(2, "I1", "题", ["P9"], "正文")]), /没有要点 P9/);
  assert.equal(fold([...head, establish(4, "I1")]).sessions[0].topics[0].state, "established");
});

test("正文在出口前都能改，锁定之后冻住", () => {
  const events = [turn(1, "聊"), point(2, "P1", "一句"),
    create(3, "I1", "题", ["P1"], "第一版"),
    create(4, "I1", "题", ["P1"], "第二版", "I1")];
  const s = fold(events).sessions[0];
  assert.equal(s.topics.length, 1, "同一议题只留最新那份草稿");
  assert.equal(s.topics[0].body, "第二版");
  // 成立到出口之间仍是讨论期：改正文保留 established 状态。
  const mid = fold([...events, establish(5, "I1"), create(6, "I1", "题", ["P1"], "第三版", "I1")]);
  assert.equal(mid.sessions[0].topics[0].state, "established");
  assert.equal(mid.sessions[0].topics[0].body, "第三版");
  assert.equal(mid.sessions[0].topics[0].establishedAt, T(5), "成立时刻不被改写");
  // 锁定出口之后正文冻住。
  assert.throws(
    () => fold([...events, establish(5, "I1"), release(6, "I1"), create(7, "I1", "题", ["P1"], "第四版", "I1")]),
    /锁定出口：正文不往回改/,
  );
});

test("要点同 id 再记一条是更新；已收编的不能改", () => {
  const head = [turn(1, "聊"), point(2, "P1", "旧内容")];
  const updated = fold([...head, point(3, "P1", "新内容", null, "P1")]);
  assert.equal(updated.sessions[0].points.length, 1, "界面只留最新那条");
  assert.equal(updated.sessions[0].points[0].text, "新内容");
  const withTopic = fold([...head, create(3, "I1", "题", ["P1"], "正文"), establish(4, "I1")]);
  assert.equal(withTopic.sessions[0].points[0].absorbedBy, "I1");
  assert.throws(
    () => fold([...withTopic.sessions[0] && [...head, create(3, "I1", "题", ["P1"], "正文"), establish(4, "I1"), point(5, "P1", "改", null, "P1")]]),
    /已经被 I1 收编/,
  );
});

test("a round nobody wrote down drives the plan; no retired box blocks signing", () => {
  const head = [turn(1, "聊")];
  const fresh = fold(head).sessions[0];
  assert.equal(nextAction(fold(head), null).what, "写目标", "有一轮、还没有目标：先写目标，不开段");
  assert.equal(nextAction(fold([...head, aim(2, "把这件事说清")]), null).what, "开段", "目标成立后才往清单里写第一条");
  assert.ok(!signBlockers(null, fresh, null).some((b) => b.includes("格")), "四格不挡签收：它回答定到哪了，不是门");
});

// 讨论屏印这一期的名字与目标句，下面是原文：人在这里不按任何按钮（签收在验收屏）。
// 四格退场之后，屏上不再有那四栏，导航条也只留「找」。
test("the discussion screen puts the period's name and goal above the raw text", () => {
  const doc = fold([
    turn(1, "聊"),
    { v: 1, at: T(2), k: "goal.set", s: null, text: "要定下来的那一件事", by: "agent" },
    { v: 53, at: T(3), k: "session.name", s: null, text: "第一期", by: "agent" },
  ]);
  const html = renderBoard(doc, null, { zone: "Asia/Shanghai", events: 10 });
  assert.match(html, /第一期/u, "名字在屏上");
  assert.match(html, /目标 · 要定下来的那一件事/u, "目标句在名字下面");
  assert.match(html, /<li class="turn user" id="turn-1"/u, "原文也在");
  assert.doesNotMatch(html, /已定|未定|已否/u, "四格不再印在讨论屏上");
  assert.doesNotMatch(html, /data-gate="topic-establish"/);
  assert.doesNotMatch(html, /data-gate="topic-release"/);
});

// 旧账本里「已定」「已否」缺字段时，事件校验仍按当时那一版拒；第 54 版起四格退场，新行一律拒。
test("old decided rows keep their rules, and no new decision row can land", () => {
  const root = workspace("discussion-boxes");
  append(root, { v: 1, at: T(1), k: "config.change", s: null, key: "review", from: null, to: { required: [], exempt: [] }, why: "基线", by: "agent" });
  append(root, turn(1, "聊"));
  const bad = (ev) => assert.throws(() => validateEvent({ ...ev, v: 53 }, T(ev.at)));
  bad({ v: 53, at: T(2), k: "decision", s: null, target: "decided", id: "D1", text: "没有理由", by: "agent" });
  bad({ v: 53, at: T(3), k: "decision", s: null, target: "decided", id: "D1", text: "没有反例", why: "因为", by: "agent" });
  bad({ v: 53, at: T(4), k: "decision", s: null, target: "rejected", id: "R1", text: "没有复活条件", why: "不行", by: "agent" });
  bad({ v: 53, at: T(5), k: "decision", s: null, target: "open", id: "O1", text: "没有卡点", by: "agent" });
  append(root, { v: 53, at: T(6), k: "decision", s: null, target: "decided", id: "D1", text: "写全了", why: "因为", counter: "除非", by: "agent" });
  const doc = fold(readEvents(root));
  assert.equal(doc.sessions[0].decided.length, 1, "旧行照读");
  // 新含义下的同一行：写者已经不在，校验在记账之前就拒。
  assert.throws(
    () => validateEvent({ v: 54, at: T(7), k: "decision", s: null, target: "decided", id: "D2", text: "新的一行", why: "因为", counter: "除非", by: "agent" }, T(7)),
    /四格退场了：讨论的产物是速记与可选计划文档（docs\/DESIGN\.md）/u,
  );
});
test("the discussion screen shows both halves of the raw text, in one timeline", () => {
  const events = [
    turn(1, "你这一句"),
    { v: V, at: T(2), k: "reply", s: null, text: "我这一句", via: "hook", origin: "dsh", mid: "m-1" },
  ];
  const doc = fold(events);
  const html = renderBoard(doc, { zone: "UTC" });
  assert.match(html, /你这一句/, "人说的那一半在");
  assert.match(html, /我这一句/, "我说的那一半也在");
  const order = [html.indexOf("你这一句"), html.indexOf("我这一句")];
  assert.ok(order[0] >= 0 && order[1] >= 0, "两句都被画出来");
  const s = doc.sessions[0];
  assert.equal(s.replies.length, 1, "回复折在 session.replies 里，与 turns 并列");
  assert.equal(s.turns.length, 1, "回复不增加轮次");
});


// 出口：从议题拆出来的条目 —— 只有锁定出口的议题能拆，拆了议题那头记得住。
test("只认锁定出口的议题：没出口的写不进清单，拆过之后议题知道自己出口了哪几条", async () => {
  const { parse } = await import("../core/mechanisms/executors/plan.mjs");
  const head = [turn(1, "聊"), point(2, "P1", "一句"), create(3, "I1", "题", ["P1"], "正文")];
  const draftOnly = fold(head).sessions[0];
  assert.equal(draftOnly.topics[0].state, "draft");
  // 折：没出口的议题不能挂条目。
  assert.throws(
    () => fold([...head, { v: V, at: T(4), k: "task.add", s: null, id: "T1", title: "一条", criteria: "c", topic: "I1" }]),
    /还没锁定出口/,
  );
  // 折：没有的议题也不能挂。
  assert.throws(
    () => fold([...head, { v: V, at: T(4), k: "task.add", s: null, id: "T1", title: "一条", criteria: "c", topic: "I9" }]),
    /没有 I9/,
  );
  // 清单能读懂 来自： 这一行，并且不再把它当成看不懂的那一行。
  const text = "# 这一期\n\n## 段 S01.1\n- [?] 从议题拆出来的一条\n  来自：I1\n  标准：看：能跑（命令退出 0）\n";
  const read = parse(text);
  assert.deepEqual(read.problems, []);
  assert.equal(read.items[0].topic, "I1");
});

test("出口之后条目带着议题号，议题那头记下它出口了谁", () => {
  const events = [turn(1, "聊"), point(2, "P1", "一句"), create(3, "I1", "题", ["P1"], "正文"),
    establish(4, "I1"), release(5, "I1"),
    { v: V, at: T(6), k: "task.add", s: null, id: "T1", title: "出口的一条", criteria: "c", topic: "I1" },
    { v: V, at: T(7), k: "task.add", s: null, id: "T2", title: "又一条", criteria: "c", topic: "I1" }];
  const s = fold(events).sessions[0];
  assert.deepEqual(s.tasks.map((one) => one.topic), ["I1", "I1"]);
  assert.equal(s.topics[0].exportedAt, T(6), "第一次出口的时刻");
  assert.deepEqual(s.topics[0].exported, ["T1", "T2"], "议题记下出口了哪几条");
  // 出口过之后下一步不再指着"去拆它"。
  const next = nextAction(fold(events), null);
  assert.notEqual(next.what, "出口议题");
});

// CLI 一路：清单里写 来自：D1，账本里没有这个号整批拒并点名第几行；
// 旧账本里真有 D1 时照认——退场的是写者，不是历史。
test("the CLI refuses a 来自 line for a number the ledger does not have", async () => {
  const { workspace } = await import("./support/lib.mjs");
  const { append, readEvents } = await import("../lib/store.mjs");
  const { deed, writePlan } = await import("./support/cli.mjs");
  const soon = (n) => new Date(Date.now() + 60000 * n).toISOString();
  const root = workspace("decision-source-cli");
  const init = boot(root, "开一期");
  assert.equal(init.status, 0, init.stderr);
  const before = readEvents(root).length;
  writePlan(root, "# 这一期\n\n## 段\n- [?] 从旧账本的一条来\n  来自：D1\n  标准：看：能跑（命令退出 0）\n");
  const refused = deed(root, "submit");
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /D1/u);
  assert.equal(readEvents(root).length, before, "拒了就是一个字都不落");
  // 旧账本里落过 D1（含义第 53 版）之后再交：条目带「来自」落进账本。
  append(root, { v: 53, at: soon(3), k: "decision", s: null, target: "decided", id: "D1", text: "定下来了", why: "因为", counter: "除非", by: "agent" });
  const ok = deed(root, "submit");
  assert.equal(ok.status, 0, ok.stderr);
  const landed = readEvents(root).filter((one) => one.k === "task.add");
  assert.equal(landed.length, 1);
  assert.equal(landed[0].topic, "D1", "账本记下它来自哪一条");
});
// 四格退场：命令面不再有 decide 这个动作，它连一个字都不落；签收仍然只在面板上按。
test("the decide verb is gone, and only signing waits for a person", () => {
  const cwd = workspace("decide-retired");
  assert.equal(boot(cwd, "起点").status, 0);
  const before = readEvents(cwd).length;
  const gone = deed(cwd, "decide", "第一件事定下来了", "--why", "量过", "--counter", "除非量错");
  assert.equal(gone.status, 1);
  assert.match(gone.stderr, /没有这个动作：decide/u);
  assert.equal(readEvents(cwd).length, before, "退场的动作一个字也不进账本");
  const signed = deed(cwd, "sign", "可以");
  assert.equal(signed.status, 1);
  assert.match(signed.stderr, /面板/u);
});

// 旧账本里的一行 decision（含义第 53 版）：check --ledger 仍然干净——
// 退场的是写者，不是历史；读不懂的才是坏账。
test("a v53 decision row still replays clean", () => {
  const root = workspace("decision-legacy");
  assert.equal(boot(root, "起点").status, 0);
  append(root, {
    v: 53, at: new Date(Date.now() + 60000).toISOString(), k: "decision", s: null,
    target: "decided", id: "D1", text: "旧账本里定下来的", why: "当时有凭据", counter: "除非那凭据变了", by: "agent",
  });
  const check = deed(root, "check", "--ledger");
  assert.equal(check.status, 0, check.stderr || check.stdout);
  assert.match(check.stdout, /账本干净/u);
  assert.equal(fold(readEvents(root)).sessions[0].decided.length, 1);
});