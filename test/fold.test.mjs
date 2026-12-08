import test from "node:test";
import assert from "node:assert/strict";
import { fold } from "../core/fold.mjs";
import { reviewable } from "../core/policy/review/gate.mjs";
import { userTurns } from "../core/facts/turns.mjs";

const T = (n) => new Date(Date.UTC(2026, 10, 22, 10, n)).toISOString();

const turn = (n, said = "hi", s = null) => ({ v: 1, at: T(n), k: "turn", s, who: "user", said });
const add = (n, id, files = []) => ({ v: 1, at: T(n), k: "task.add", s: null, id, title: id, criteria: "c", files });
const done = (n, id) => ({ v: 1, at: T(n), k: "task.done", s: null, id, evidence: "ran", by: "agent" });
const review = (n, segment, verdict = "pass", findings = []) => ({
  v: 1, at: T(n), k: "review.log", s: null, segment, by: "qa", verdict, brief: "b.md", findings,
});
const judgePass = (n, segment) => ({ v: 1, at: T(n), k: "judge.pass", s: null, segment, by: "user" });
const rework = (n, segment, tasks, why = "不够", by = "qa") => ({ v: 1, at: T(n), k: "judge.rework", s: null, segment, tasks, why, by });
const sign = (n, words = "可以", title = "第一期") => ({ v: 1, at: T(n), k: "sign", s: null, words, title, by: "user" });

test("the first recorded turn opens a session by itself", () => {
  const doc = fold([turn(1, "先把这一段跑完")]);
  assert.equal(doc.sessions.length, 1);
  assert.equal(doc.sessions[0].id, "S01");
  assert.equal(doc.sessions[0].turns.length, 1);
  assert.equal(doc.sessions[0].closedAt, null);
});

test("a turn the agent wrote for itself is read, but it is not a round", () => {
  const events = [turn(1, "先看看"), { v: 2, at: T(2), k: "turn", s: null, who: "agent", said: "我改了三处" }];
  const doc = fold(events);
  assert.equal(doc.sessions[0].turns.length, 2, "旧账本里的自述照读");
  assert.equal(userTurns(doc.sessions[0]).length, 1, "但它不算一轮");
});

test("the same ledger always folds to the same document", () => {
  const events = [turn(1), add(2, "T1"), done(3, "T1"), judgePass(4, "S01.1")];
  assert.deepEqual(fold(events), fold(events));
});

test("a segment exists only once a task arrives, and a judged one never reopens by accident", () => {
  const doc = fold([turn(1), add(2, "T1")]);
  assert.equal(doc.sessions[0].segments.length, 1);
  assert.equal(doc.sessions[0].segments[0].id, "S01.1");
  assert.equal(doc.sessions[0].tasks[0].segment, "S01.1");
  const after = fold([turn(1), add(2, "T1"), done(3, "T1"), judgePass(4, "S01.1"), add(5, "T2")]);
  assert.equal(after.sessions[0].segments.length, 2);
  assert.equal(after.sessions[0].segments[1].id, "S01.2");
  assert.equal(after.sessions[0].tasks[1].segment, "S01.2");
});

// 当前含义版本：从预备段里改出去会真挪（v14 起）。
// 含义第 24 版起，改到下一段要有落脚的地方（清单里排好的那一段）；旧版本按当时那套读。
const carry = (n, id, v = 24) => ({ v, at: T(n), k: "task.carry", s: null, id });
const carryOld = (n, id) => carry(n, id, 14);
const brief = (n, segment) => ({
  v: 1, at: T(n), k: "review.brief", s: null, segment, brief: "b.md", briefDigest: "a".repeat(64), guideDigest: "c".repeat(64),
});
// 第 11 版起：已发出的那份清单还在等结论时，新活自己开下一段。这条规矩按写它的版本重放。
const add11 = (n, id) => ({ ...add(n, id), v: 11 });

test("an entry not yet done moves to the planned next segment, and that segment takes what comes after it", () => {
  const doc = fold([
    turn(1), add(2, "T1"), add(3, "T2"), add(4, "T3"), done(5, "T1"),
    { v: 24, at: T(6), k: "segment.plan", s: null, segment: "S01.2" },
    carry(7, "T2"), carry(8, "T3"), add(9, "T4"),
  ]);
  const [session] = doc.sessions;
  assert.equal(session.segments.length, 2, "一批挪动只落一段：十条未做的条目不该开出十个段");
  for (const id of ["T2", "T3"])
    assert.equal(session.tasks.find((one) => one.id === id).segment, "S01.2", id + " 落进清单排好的那一段");
  // 手写的一条新活没写节，落在接收交付的那一段（S01.1）——排好的段只由清单往里放。
  assert.equal(session.tasks.find((one) => one.id === "T4").segment, "S01.1");
  assert.equal(session.segments[0].closedAt, null, "原来那一段没被封：它只是不再收东西");
});

test("a segment waiting for a verdict takes no new work: the next entry opens a segment", () => {
  const doc = fold([turn(1), add11(2, "T1"), add11(5, "T2"), done(3, "T1"), brief(4, "S01.1")].sort((a, b) => a.at.localeCompare(b.at)));
  const session = doc.sessions[0];
  assert.equal(session.tasks.find((one) => one.id === "T2").segment, "S01.2", "清单发出去了还在等结论，新活落到下一段");
  assert.equal(session.segments[0].closedAt, null, "等结论的那一段没被封：它只是不再收东西");
});

test("a line that landed while the segment was frozen still replays: freeze is a write-side gate", () => {
  // 冻结是「别在审的时候改」，不是「把写下去的行判成坏账」。读的一侧一律照读：
  // 拦在 fold 里时，任一条交付落在一份没人回答的清单之后，整本账就重放不动，
  // 面板整页停在「账本里有读不动的行」。
  const doc = fold([
    turn(1), add11(2, "T1"), { ...brief(3, "S01.1"), v: 19 }, { ...done(4, "T1"), v: 19 },
  ]);
  const task = doc.sessions[0].tasks[0];
  assert.equal(task.status, "done");
  assert.equal(task.evidence.length, 1);
});

test("a second brief supersedes the first one nobody answered: the segment stops waiting", () => {
  // 一段发过好几份清单是常态（前一份写得不对、或者作者改了字节另出一份）。
  // 「有哪一份没被回答」当在等结论，往后再出一份、被回答，这一段也永远解不开。
  const doc = fold([
    turn(1), add11(2, "T1"), done(3, "T1"), brief(4, "S01.1"),
    { ...brief(5, "S01.1"), brief: "b2.md" },
    { v: 3, at: T(6), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "fail", brief: "b2.md", findings: [], rework: ["T1"], why: "不够" },
    add11(7, "T2"),
  ]);
  const session = doc.sessions[0];
  assert.equal(session.segments.length, 1, "最后那份被回答了，这一段就不再等结论：新活还落它这里");
  assert.equal(session.tasks.find((one) => one.id === "T2").segment, "S01.1");
});

test("there is one next segment, and work written after it lands in it", () => {
  // 送审的那一批不再接收交付，接下来的活全进同一个预备段：后来的新活不该每批开一个新段。
  const doc = fold([
    turn(1), add11(2, "T1"), done(3, "T1"), brief(4, "S01.1"),
    add11(5, "T2"), add11(6, "T3"), add11(7, "T4"),
  ]);
  const session = doc.sessions[0];
  assert.equal(session.segments.length, 2, "下一段只有一个：写几条新活都还是它");
  assert.equal(session.segments[1].plannedAt, null, "它是自己开的，不是清单排的");
  for (const id of ["T2", "T3", "T4"]) {
    assert.equal(session.tasks.find((one) => one.id === id).segment, "S01.2", id + " 该在下一段里");
  }
});

test("改到下一段 out of a segment that already delivered hands the work to the planned one", () => {
  // 那一段里既有交过的、也有没做的：这一段要送审，没做的挪进清单排好的那一节，
  // 这一段自己不再接新活——不然它永远出不了清单（清单要等交付完）。
  const doc = fold([
    turn(1), add11(2, "T1"), add11(3, "T3"), done(4, "T1"), brief(5, "S01.1"),
    { v: 24, at: T(6), k: "segment.plan", s: null, segment: "S01.2" },
    carry(7, "T3"), add11(8, "T4"),
  ]);
  const session = doc.sessions[0];
  const t3 = session.tasks.find((one) => one.id === "T3");
  const t4 = session.tasks.find((one) => one.id === "T4");
  assert.equal(t3.segment, "S01.2", "改到下一段落进清单排好的那一段");
  // 清单发出去的那一段不再收新活：T4 自己开下一段（排在 S01.2 之后）。
  assert.equal(t4.segment, "S01.3");
});

test("a carry row written before meaning 14 still reads as staying put", () => {
  // 旧账本里那一批「改到下一段」是在原地不动的那套含义下写的：照它当时的意思读，
  // 不然这些行一升级就会把一段的收尾判成坏账。
  const doc = fold([
    turn(1), add11(2, "T1"), done(3, "T1"), brief(4, "S01.1"),
    add11(5, "T2"), add11(6, "T3"), { v: 13, at: T(7), k: "task.carry", s: null, id: "T3" },
  ]);
  const session = doc.sessions[0];
  assert.equal(session.segments.length, 2, "旧行不开新段");
  assert.equal(session.tasks.find((one) => one.id === "T3").segment, "S01.2");
});

test("a carry needs a segment after this one to exist", () => {
  // 站在最末那一段里写「改到下一段」：下一段由清单给，不能自己凭空开一个。
  assert.throws(
    () => fold([turn(1), add11(2, "T1"), carry(3, "T1")]),
    /改到下一段得先有下一段/u,
  );
  // 清单排好了下一段，同一个动作就落得下。
  const doc = fold([
    turn(1), add11(2, "T1"), add11(3, "T2"),
    { v: 24, at: T(4), k: "segment.plan", s: null, segment: "S01.2" },
    { v: 24, at: T(5), k: "task.carry", s: null, id: "T2" },
  ]);
  const session = doc.sessions[0];
  assert.equal(session.tasks.find((one) => one.id === "T2").segment, "S01.2");
});

test("a delivery does not move: 改到下一段 is for work not yet done", () => {
  assert.throws(() => fold([turn(1), add(2, "T1"), done(3, "T1"), carry(4, "T1")]), /只有没做的能改到下一段/u);
});

test("judging closes the segment and accepts what was delivered", () => {
  const doc = fold([turn(1), add(2, "T1"), done(3, "T1"), judgePass(4, "S01.1")]);
  const [task] = doc.sessions[0].tasks;
  assert.equal(task.status, "accepted");
  assert.ok(doc.sessions[0].segments[0].closedAt);
});

test("a rework sends the named task back, clears its evidence, and voids the verdict", () => {
  const doc = fold([
    turn(1), add(2, "T1"), done(3, "T1"),
    review(4, "S01.1", "pass"),
    judgePass(5, "S01.1"),
    rework(6, "S01.1", ["T1"], "记录不足"),
  ]);
  const session = doc.sessions[0];
  assert.equal(session.tasks[0].status, "todo");
  assert.equal(session.tasks[0].evidence.length, 0, "旧交付记录不跟着新交付走");
  assert.equal(session.segments[0].reviewVerdict, null);
  assert.equal(session.segments[0].closedAt, null);
  assert.equal(session.reviews[0].voidedAt, T(6), "结论留在账本里，但不再算数");
});

test("signing closes the period and the next turn opens a new one", () => {
  const doc = fold([turn(1), add(2, "T1"), done(3, "T1"), judgePass(4, "S01.1"), sign(5), turn(6)]);
  assert.equal(doc.sessions[0].closeKind, "signed");
  assert.equal(doc.sessions[0].title, "第一期");
  assert.equal(doc.sessions[1].id, "S02");
});

test("shelving keeps the unfinished work in the record", () => {
  const doc = fold([turn(1), add(2, "T1"), { v: 1, at: T(3), k: "shelve", s: null, why: "换方向", by: "user" }]);
  assert.equal(doc.sessions[0].closeKind, "shelved");
  assert.equal(doc.sessions[0].tasks[0].status, "todo");
  assert.equal(doc.sessions[0].words, "换方向");
});

test("an unknown session id in the ledger is a broken ledger, not a silent reset", () => {
  assert.throws(() => fold([turn(1, "x", "S99")]), /没有这个会话/);
});

test("a judgement cannot close a segment holding unfinished tasks", () => {
  assert.throws(() => fold([turn(1), add(2, "T1"), judgePass(3, "S01.1")]), /还有未完成的条目/);
});

// The guarantees the review asked for: writing into last period, inventing a
// second session, and reusing an id are all refused before the line lands.
test("only a turn opens a period; a task cannot invent one", () => {
  assert.throws(() => fold([add(1, "T1")]), /还没有会话/);
  assert.throws(() => fold([turn(1), sign(2), add(3, "T1")]), /已经结束/);
  assert.throws(() => fold([turn(1), sign(2), turn(3, "x", "S01")]), /已经结束/);
});

test("a duplicate id is refused instead of shadowing the first one", () => {
  assert.throws(() => fold([turn(1), add(2, "T1"), add(3, "T1")]), /已经有 T1/);
  assert.throws(
    () => fold([turn(1), { v: 28, at: T(2), k: "point.add", s: null, id: "P1", text: "t" }, add(3, "P1")]),
    /已经有 P1/,
  );
});

test("a settled segment takes no second delivery of the same work, and a rework puts it back on the desk", () => {
  const base = [turn(1), add(2, "T1"), done(3, "T1"), judgePass(4, "S01.1")];
  // 同一条活不能交两次，也不能判两次：这两条与段关不关无关。
  assert.throws(() => fold([...base, done(5, "T1")]), /不在未做状态/);
  assert.throws(() => fold([...base, judgePass(5, "S01.1")]), /已经判过了/);
  // 关着的段照样能再审一次：审查是回头看的工具，它不锁段（D53）。
  const again = fold([...base, review(5, "S01.1", "fail")]);
  assert.equal(again.sessions[0].segments[0].reviewVerdict, "fail");
  // 打回是唯一把已经算清的活放回桌面的路：条目回到未做，这一段跟着重新开着。
  const reopened = fold([...base, rework(5, "S01.1", ["T1"])]);
  assert.equal(reopened.sessions[0].segments[0].closedAt, null);
  assert.equal(reopened.sessions[0].tasks[0].status, "todo");
});

test("a segment closes when its last piece of work lands, and a rework opens it again", () => {
  // 含义第 50 版起，段的开合是算出来的：最后一条活有了着落，它自己就关；
  // 谁也不会握着一把"再开"的锁——打回一条活，那一段当场重新开着。
  const now = (n, k, extra) => ({ v: 50, at: T(n), k, s: null, ...extra });
  const events = [
    now(0, "turn", { who: "user", words: "开工" }),
    now(1, "task.add", { id: "T1", title: "一", criteria: "看：ok", source: null }),
    now(2, "task.done", { id: "T1", evidence: "ok", by: "agent" }),
  ];
  const shut = fold(events).sessions[0];
  assert.notEqual(shut.segments[0].closedAt, null, "只有一条活，它交了这一段的活就完了");
  const again = fold([...events, now(3, "task.add", { id: "T2", title: "二", criteria: "看：ok", source: null })]).sessions[0];
  assert.equal(again.tasks.find((one) => one.id === "T2").segment, "S01.2", "新活自己开一段，不落进已经算清的那段");
  const back = fold([
    ...events,
    now(3, "task.add", { id: "T2", title: "二", criteria: "看：ok", source: null }),
    now(4, "task.done", { id: "T2", evidence: "ok", by: "agent" }),
    now(5, "review.log", { segment: "S01.1", by: "qa", verdict: "fail", brief: "b.md", results: [{ id: "T1", verdict: "unmet" }], rework: ["T1"], why: "不对" }),
  ]).sessions[0];
  assert.equal(back.tasks.find((one) => one.id === "T1").status, "todo");
  assert.equal(back.segments[0].closedAt, null, "打回之后这一段重新开着");
  assert.notEqual(back.segments[1].closedAt, null, "后一段自己有活算清，仍然关着");
});

test("a rework cannot reach a task that belongs to another segment", () => {
  const events = [
    turn(1), add(2, "T1"), done(3, "T1"), judgePass(4, "S01.1"),
    add(5, "T2"), done(6, "T2"),
  ];
  assert.throws(() => fold([...events, rework(7, "S01.2", ["T1"])]), /打回不能跨段/);
});

test("a refused event leaves the document exactly as it was", () => {
  const events = [turn(1), add(2, "T1")];
  const before = fold(events);
  try {
    fold([...events, done(3, "T9")]);
  } catch {
    /* refused */
  }
  assert.deepEqual(fold(events), before);
});

test("signing refuses to close a period with work still owed", () => {
  assert.throws(() => fold([turn(1), add(2, "T1"), sign(3)]), /没结清/);
});

// 更早的账本里那些没点名的结论一样挡着 pass：规则是记录在账本上那条说了什么，
// 不是它当时是第几版。否则同一条历史结论会因为"新来的那行是第 4 版"而变得可以被覆盖。
test("a standing fail written before verdicts named anything still blocks a later pass", () => {
  const old = { v: 2, at: T(5), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "fail", brief: "b.md", findings: ["x"] };
  const pass4 = { v: 4, at: T(6), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "pass", brief: "b2.md" };
  const ledger = [turn(1), add(2, "T1"), done(3, "T1"), old];
  assert.throws(() => fold([...ledger, pass4]), /没有可结清的东西/u);
  // 旧账本里那一行照读成历史：结论作废，段回到没人判过的样子。
  const overturned = { v: 4, at: T(6), k: "review.overturn", s: null, review: "R1", why: "看错了", by: "user" };
  assert.equal(fold([...ledger, overturned, { ...pass4, at: T(7) }]).sessions[0].segments[0].verdict, "pass");
});

// 一条不合格不会被后一条 pass 悄悄顶掉：它点名的条目得先重新交付。
// 判没判过看的是记录在账本上那条记录说了什么——不是新来的那条带着几版的版本号（每行都是最新版）。
test("a standing fail outranks a later pass until the work it named is delivered again", () => {
  const fail = { v: 3, at: T(5), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "fail", brief: "b.md", findings: ["x"], rework: ["T1"], why: "没跑" };
  const pass = { v: 3, at: T(7), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "pass", brief: "b2.md" };
  const before = [turn(1), add(2, "T1"), done(3, "T1"), fail];
  // 没重新交付之前连结论都落不了：先交付，才轮得到"能不能判"。
  assert.throws(() => fold([...before, { ...pass, at: T(6) }]), /还有没交付的/u);
  // 放弃是另一条落过的决定，它自己也带着理由：被点名的那条改主意不做了，
  // 就没有交付等着结清，结论可以落下来（下一个审查者读得到它被放弃这件事）。
  const dropped = { v: 3, at: T(6), k: "task.drop", s: null, id: "T1", why: "不做了" };
  const noWork = fold([...before, dropped, pass]);
  assert.equal(noWork.sessions[0].segments[0].verdict, "pass");
  assert.equal(noWork.sessions[0].tasks[0].status, "dropped");
  const again = { v: 3, at: T(6), k: "task.done", s: null, id: "T1", evidence: "again", by: "agent" };
  const doc = fold([...before, again, pass]);
  assert.equal(doc.sessions[0].segments[0].verdict, "pass");
  assert.equal(doc.sessions[0].segments[0].closedAt, T(7));
});
test("a rework takes back the paths the delivered work touched, not just the claim", () => {
  const touched = (n, id, changed) => ({
    v: 3, at: T(n), k: "task.done", s: null, id, evidence: "ran", by: "agent", changed, bytes: { [changed[0]]: 40 },
  });
  const before = fold([turn(1), add(2, "T1"), touched(3, "T1", [".gitignore", "notes.md"])]);
  assert.deepEqual(before.sessions[0].tasks[0].changed, [".gitignore", "notes.md"]);
  const after = fold([
    turn(1), add(2, "T1"), touched(3, "T1", [".gitignore", "notes.md"]),
    { v: 3, at: T(4), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "fail", brief: "b.md", why: "不够", rework: ["T1"] },
    touched(5, "T1", ["notes.md"]),
  ]);
  const task = after.sessions[0].tasks[0];
  assert.deepEqual(task.changed, ["notes.md"], "退回的那条交付碰过的路径不再算这一段的性质");
  assert.deepEqual(task.sizes ?? {}, {}, "字节那一格不再由交付填");
  // 路径声明不再决定要不要审（审查没有门了）；这里只留一条事实：退回之后这一条仍交着，可判。
  assert.equal(reviewable(before.sessions[0], before.sessions[0].segments[0]), true, "交过一次，就有可判的东西");
  assert.equal(reviewable(after.sessions[0], after.sessions[0].segments[0]), true, "退回之后再交，仍然可判");
  // 退回那一刻也得干净：不等下一次交付重算，被退回的那条交付碰过的路径当场就不再算。
  const justReworked = fold([
    turn(1), add(2, "T1"), touched(3, "T1", [".gitignore", "notes.md"]),
    { v: 3, at: T(4), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "fail", brief: "b.md", why: "不够", rework: ["T1"] },
  ]);
  assert.deepEqual(justReworked.sessions[0].tasks[0].changed, [], "退回当场，那批路径就不在条目上了");
});
test("taking a delivery back, or sending it to rework, also gives its paths back", () => {
  const touched = (n, id, changed) => ({
    v: 3, at: T(n), k: "task.done", s: null, id, evidence: "ran", by: "agent", changed, bytes: { [changed[0]]: 40 },
  });
  const undone = fold([
    turn(1), add(2, "T1"), touched(3, "T1", [".gitignore", "notes.md"]),
    { v: 3, at: T(4), k: "task.undo", s: null, id: "T1", why: "说错了话" },
  ]);
  assert.deepEqual(undone.sessions[0].tasks[0].changed, [], "撤回之后，那条交付碰过的路径不再算这一段的性质");
  assert.deepEqual(undone.sessions[0].tasks[0].sizes, {});
  const reworked = fold([
    turn(1), add(2, "T1"), touched(3, "T1", [".gitignore", "notes.md"]),
    { v: 5, at: T(4), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "pass", brief: "b.md" },
    { v: 5, at: T(5), k: "judge.rework", s: null, segment: "S01.1", tasks: ["T1"], why: "补记", by: "user" },
  ]);
  assert.deepEqual(reworked.sessions[0].tasks[0].changed, [], "人点名重做之后，路径同样归零");
  assert.deepEqual(reworked.sessions[0].tasks[0].sizes, {});
});
test("a delivery that only pins files still counts as touching them", () => {
  const config = { review: { required: ["core/**"], exempt: ["*.md"] } };
  const pinnedOnly = {
    v: 3, at: T(3), k: "task.done", s: null, id: "T1", evidence: "重新记", by: "agent",
    files: [{ path: "core/fold.mjs", digest: "a".repeat(64) }], changed: [],
  };
  const doc = fold([turn(1), add(2, "T1"), pinnedOnly]);
  const task = doc.sessions[0].tasks[0];
  assert.deepEqual(task.changed, ["core/fold.mjs"], "手工 --digest 交付没有工作区差，记下的文件就是它碰过的");
  assert.equal(reviewable(doc.sessions[0], doc.sessions[0].segments[0]), true);
});
// 撤回那行自己写着撤的是哪份字节：重放读它，不拿"最后一条交付"去猜。
// 猜出来的那份会跟着将来的形状改口——加一条交付，历史里的撤回就换了个说法。
test("a take-back is read from the line that recorded it, not from the delivery it guesses", () => {
  const delivered = {
    v: 8, at: T(3), k: "task.done", s: null, id: "T1", evidence: "ran", by: "agent",
    files: [{ path: "a.txt", digest: "a".repeat(64) }],
  };
  const said = {
    v: 8, at: T(4), k: "task.undo", s: null, id: "T1", why: "说错了话", by: "agent",
    undoes: [{ path: "b.txt", digest: "b".repeat(64) }],
  };
  const doc = fold([turn(1), add(2, "T1"), delivered, said]);
  assert.equal(doc.sessions[0].tasks[0].undone[0].undoes[0].path, "b.txt", "账本那行说撤的是 b.txt");
  const older = fold([turn(1), add(2, "T1"), delivered, { ...said, undoes: undefined }]);
  assert.equal(older.sessions[0].tasks[0].undone[0].undoes[0].path, "a.txt", "旧行没有这一格，才退回最后一条交付");
});


// 签收核对的对象是各段的结论，所以它退回去的也只能是段：点条目在账本这一层就该拒，
// 不能只靠 CLI 挡——别的地方照样能写出这个形状的行。
test("a whole-period verdict names segments, and a task id is refused in the ledger too", () => {
  const pass = (n, segment) => ({ v: 9, at: T(n), k: "review.log", s: null, segment, by: "qa", verdict: "pass",
    brief: segment + ".md", briefDigest: "a".repeat(64) });
  const whole = (n, verdict, rework) => ({ v: 9, at: T(n), k: "review.log", s: null, scope: "session", by: "qa2",
    verdict, brief: "all-1.md", briefDigest: "b".repeat(64),
    ...(verdict === "fail" ? { rework, why: "那一段的结论没对上这一期" } : {}) });
  const base = [turn(1), add(2, "T1"), done(3, "T1"), pass(4, "S01.1"),
    add(5, "T2"), done(6, "T2"), pass(7, "S01.2")];
  assert.throws(() => fold([...base, whole(8, "fail", ["T1"])]), /不是段/, "签收核对点不了条目");
  const session = fold([...base, whole(8, "fail", ["S01.1"])]).sessions[0];
  assert.equal(session.segments[0].closedAt, null, "被点名的段整段重开");
  assert.equal(session.tasks[0].status, "done", "段里的条目保持交付");
  assert.equal(session.segments[1].closedAt !== null, true, "没被点名的段不动");
  assert.notEqual(session.reviews.find((one) => one.scope === "segment").voidedAt, null, "那一段原先的结论留史作废");
  // 作废它的是一条结论，所以那一格记的是结论号：记成段号的话，"谁把它顶掉的"
  // 看着像"这一段顶掉了自己"，跟同名字段的语义（同文件里另一处记 R<n>）也对不上。
  const older = session.reviews.find((one) => one.scope === "segment");
  const newer = session.reviews.find((one) => one.scope === "session");
  assert.equal(older.supersededBy, newer.id, "被签收核对作废的结论记下顶掉它的那一条结论号");
  assert.match(older.supersededBy, /^R\d+$/, "记的是结论号，不是段号");
});

// 第 15 版起撤回也能撤一条放弃：账本只追加，撤的是它此刻的效力。放弃错了却只能新开
// 一条，等于让错口径一直挂在账本里，而新开的那条说的又是同一件事。
const drop = (n, id, why = "不做了") => ({ v: 15, at: T(n), k: "task.drop", s: null, id, why });
const undo15 = (n, id, why = "放弃错了") => ({ v: 15, at: T(n), k: "task.undo", s: null, id, why, by: "user" });

test("a drop that was taken back returns to todo, and the task says it walked that way", () => {
  const doc = fold([turn(1), add(2, "T1"), drop(3, "T1", "与另一条重复"), undo15(4, "T1", "其实不重复")]);
  const task = doc.sessions[0].tasks[0];
  assert.equal(task.status, "todo");
  assert.equal(task.deferredWhy, null);
  assert.equal(task.revived.length, 1);
  assert.equal(task.revived[0].from, "dropped");
  assert.equal(task.revived[0].why, "其实不重复");
});

test("taking back a drop is not taking back a delivery: a task with nothing delivered still refuses", () => {
  assert.throws(
    () => fold([turn(1), add(2, "T1"), { v: 15, at: T(3), k: "task.undo", s: null, id: "T1", why: "撤掉什么" }]),
    /没有可撤回的交付/u,
  );
});

test("a delivery taken back still reads the way it always did", () => {
  const doc = fold([turn(1), add(2, "T1"), done(3, "T1"), { v: 15, at: T(4), k: "task.undo", s: null, id: "T1", why: "说错了话", by: "agent" }]);
  const task = doc.sessions[0].tasks[0];
  assert.equal(task.status, "todo");
  assert.equal(task.revived.length, 0, "这一条撤的是交付，不是放弃");
  assert.equal(task.undone.length, 1);
});

// 先后只是印出来的顺序：它不进门、不进结论，改了它不算这一段被动过。
test("an entry carries the order it was written with, and can be reordered later", () => {
  const doc = fold([
    turn(1),
    { v: 17, at: T(2), k: "task.add", s: null, id: "T1", title: "后做", criteria: "c", files: [], order: 2 },
    { v: 17, at: T(3), k: "task.add", s: null, id: "T2", title: "先做", criteria: "c", files: [], order: 1 },
  ]);
  const [first, second] = doc.sessions[0].tasks;
  assert.equal(first.order, 2);
  assert.equal(second.order, 1);
  const after = fold([
    turn(1),
    { v: 17, at: T(2), k: "task.add", s: null, id: "T1", title: "后做", criteria: "c", files: [] },
    { v: 17, at: T(3), k: "task.order", s: null, id: "T1", order: 1 },
  ]);
  assert.equal(after.sessions[0].tasks[0].order, 1);
});

// 撤回一条「改到下一段」时，被走空的那一段要跟着消失：段由条目生出来，不是计划。
test("the segment a taken-back carry emptied disappears with it", () => {
  const doc = fold([
    turn(1), add(2, "T1"), add(3, "T2"), done(4, "T1"),
    { v: 24, at: T(5), k: "segment.plan", s: null, segment: "S01.2" },
    carry(6, "T2"),
    { v: 16, at: T(7), k: "task.undo", s: null, id: "T2", why: "排错了", by: "agent" },
  ]);
  const session = doc.sessions[0];
  assert.equal(session.tasks.find((one) => one.id === "T2").segment, "S01.1");
  assert.deepEqual(session.segments.map((one) => one.id), ["S01.1", "S01.2"], "清单排过的那一段留着：它不是空的格子");
});

// T88：要点记下它来自第几轮人话，议题卡据此能链回原文。
test("a point remembers which user round it came from", () => {
  const doc = fold([
    turn(1, "第一轮"),
    { v: 28, at: T(2), k: "reply", s: null, text: "我回了一句" },
    turn(3, "第三轮"),
    { v: 28, at: T(4), k: "point.add", s: null, id: "P1", text: "一句判断" },
  ]);
  const p = doc.sessions[0].points.find((one) => one.id === "P1");
  assert.equal(p.round, 2, "回复不算轮；这条要点来自第二轮人话");
});
