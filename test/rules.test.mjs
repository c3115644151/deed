import test from "node:test";
import assert from "node:assert/strict";
import { fold } from "../core/fold.mjs";
import { settledSince } from "../core/policy/review/settled-result.mjs";
import { onTheSheet } from "../core/facts/sheet.mjs";
import { byOrder, pointsAtNothing, unpinned } from "../core/policy/task.mjs";
import { freshBrief, sheetHolds } from "../core/policy/review/brief.mjs";
import { reviewDue } from "../core/policy/review/due.mjs";
import { verdictStands } from "../core/policy/review/stands.mjs";
import { reviewable } from "../core/policy/review/gate.mjs";
import { reviewOf } from "../core/policy/review/verdict.mjs";
import { reviewState } from "../core/policy/review/state.mjs";
import { stalePeriod } from "../core/policy/period.mjs";
import { nextAction } from "../core/policy/step.mjs";
import { frontOf, reading } from "../core/policy/session.mjs";
import { settledSegment } from "../core/facts/segment.mjs";
import { signBlockers } from "../core/policy/sign/blockers.mjs";
import { pinStop as pinStopFull } from "../core/policy/sign/pin-stop.mjs";
import { draft } from "../cli/plan.mjs";

const config = { review: { required: ["src/**", "core/**", "apps/**"], exempt: ["docs/**", "*.md"] } };
// 期审：段都关了之后，这一期做成的样子还要有人判。它记在整期上，判的不是条目。
const periodPass = (n, by = "period-1") => [
  { v: 20, at: T(n), k: "review.brief", s: null, scope: "session", goal: "这一期做成什么", by, brief: "period-1.md", briefDigest: "e".repeat(64) },
  { v: 20, at: T(n + 1), k: "review.log", s: null, scope: "session", by, verdict: "pass", brief: "period-1.md", briefDigest: "e".repeat(64), findings: [] },
];

const T = (n) => new Date(Date.UTC(2026, 10, 22, 10, n)).toISOString();
const turn = (n) => ({ v: 1, at: T(n), k: "turn", s: null, who: "user", said: "x" });
const add = (n, id, files = []) => ({ v: 1, at: T(n), k: "task.add", s: null, id, title: id, criteria: "c", files });
// A delivery pins a file: evidence that names no content cannot be checked
// later, so the fixtures pin one the way a real run would.
const done = (n, id, path = "core/fold.mjs") => ({ v: 1, at: T(n), k: "task.done", s: null, id, evidence: "ran", by: "agent", digest: "a".repeat(64), digestPath: path, changed: [], bytes: { [path]: 100 } });
const pass = (n, segment = "S01.1") => ({ v: 1, at: T(n), k: "judge.pass", s: null, segment, by: "user" });
const verdict = (n, v, segment = "S01.1") => ({ v: 1, at: T(n), k: "review.log", s: null, segment, by: "qa", verdict: v, brief: "b.md" });
const goal = (n, text = "把这一期收干净") => ({ v: 1, at: T(n), k: "goal.set", s: null, text, by: "user" });
// 现在的结论自己关闭这一段（事件含义第 3 版起）；老账本里的结论只算一句判断。
const sealed = (n, segment = "S01.1") => ({ v: 5, at: T(n), k: "review.log", s: null, segment, by: "qa", verdict: "pass", brief: "b.md", findings: [] });

// 一屏只放要动的活：79 条一段时，53 条已交付 + 24 条撤回/放弃逐条列出来，只会把"现在该做什么"推远。
// 判没过的那几条要带上审查者当时的原话——那正是下一条要改的地方。
test("a segment's screen keeps the live work and what the reviewer said about it", () => {
  const seg = { id: "S01.1" };
  const task = (id, status, order) => ({ id, status, title: id, criteria: "c-" + id, order, segment: seg.id, evidence: [] });
  const session = {
    id: "S01",
    segments: [seg],
    tasks: [task("T1", "todo", 1), task("T2", "todo", 2), task("T3", "done", 3), task("T5", "accepted", 4), task("T4", "dropped", 5)],
    reviews: [{ k: "review.log", scope: "segment", segment: "S01.1", by: "qa", at: T(9), results: [{ id: "T2", verdict: "unmet", note: "记录写着 3/3，实测 2/3" }] }],
  };
  const front = frontOf(session, seg);
  assert.equal(front.doing.id, "T1", "在做的是排在最前的那一条（order 说话，不是账本次序）");
  assert.deepEqual(front.waiting.map((one) => one.id), ["T2"]);
  assert.equal(front.unmet.length, 1);
  assert.equal(front.unmet[0].task.id, "T2");
  assert.equal(front.unmet[0].last.note, "记录写着 3/3，实测 2/3", "原话跟着过来，不另写一遍");
  assert.deepEqual(front.done.map((one) => one.id), ["T3", "T5"]);
  assert.deepEqual(front.closed.map((one) => one.id), ["T4"]);

  // 交付过、后来判没过的条目不在 todo 里，也就不在 unmet 里：它已经了结，等的是重开，不是再做。
  session.tasks[0].status = "done";
  session.reviews[0].results.push({ id: "T1", verdict: "unmet", note: "另一句" });
  const again = frontOf(session, seg);
  assert.deepEqual(again.unmet.map((one) => one.task.id), ["T2"], "只有还没动手的才进这一列");
  assert.deepEqual(again.done.map((one) => one.id), ["T1", "T3", "T5"]);
});

test("signing waits for every segment's work to settle, not for a review", () => {
  // 还挂着一条没做的活：段因此开着，签收被这一条挡住。换成「都交付了」它自己就关。
  const open = fold([turn(1), add(2, "T1", ["docs/a.md"]), add(3, "T2", ["docs/b.md"]), done(4, "T1", "docs/a.md")]);
  const blocked = signBlockers(open, open.sessions[0], config);
  assert.ok(blocked.length > 0, "还有一条没做完：签不了");
  assert.ok(!blocked.some((one) => /审查/u.test(one)), "挡住它的不是审查，是那一条还没着落");
});

test("an empty period reads as discussing, a delivered batch as executing, a judged one as accepting", () => {
  assert.equal(reading(fold([])), "idle");
  assert.equal(reading(fold([turn(1)])), "discuss");
  assert.equal(reading(fold([turn(1), add(2, "T1")])), "execute");
  assert.equal(reading(fold([turn(1), add(2, "T1"), done(3, "T1"), pass(4)])), "accept");
});

test("a failing review does not hold the segment open", () => {
  const doc = fold([turn(1), add(2, "T1", ["core/fold.mjs"]), done(3, "T1"), verdict(4, "fail")]);
  const session = doc.sessions[0];
  assert.equal(reviewState(config, session, session.segments[0]), "fail");
  // 不合格不锁段：活都有着落，段就由活自己关（§17.3）。旧行不重算 closedAt，
  // 但今天的读法问的是 settledSegment。
  assert.equal(settledSegment(session, session.segments[0]), true, "活都有着落：审查的 fail 不挂住这一段");
});

// A reviewer who looks and says no is not overruled by a glob.
test("a failing verdict counts even where review was not required", () => {
  const doc = fold([turn(1), add(2, "T1", ["docs/a.md"]), done(3, "T1", "docs/a.md"), verdict(4, "fail")]);
  const session = doc.sessions[0];
  assert.equal(reviewState(config, session, session.segments[0]), "fail");
});

test("a reworked delivery has no standing verdict left", () => {
  const doc = fold([
    turn(1), add(2, "T1", ["core/fold.mjs"]), done(3, "T1"),
    verdict(4, "pass"), pass(5),
    { v: 1, at: T(6), k: "judge.rework", s: null, segment: "S01.1", tasks: ["T1"], why: "交付记录不足", by: "qa" },
    done(7, "T1"),
  ]);
  const session = doc.sessions[0];
  assert.equal(reviewOf(session, session.segments[0]), null);
  assert.equal(reviewState(config, session, session.segments[0]), "missing", "要重新审,不能沿用旧结论");
});

// 清单已经交出去，下一步就是落结论——哪怕在案的结论是旧的。
// 再叫一次「另出一份」会让审查者去读一份没人回答过的旧纸，而新的那份已经在他手上。
test("a brief handed out after the last change is answered, not replaced", () => {
  const base = [
    turn(1), goal(2),
    add(3, "T1", ["core/a.mjs"]), done(4, "T1"),
    { v: 5, at: T(5), k: "review.brief", s: null, segment: "S01.1", brief: "S01.1-1.md", briefDigest: "b".repeat(64) },
    sealed(6),
    add(7, "T2", ["core/b.mjs"]), done(8, "T2"), sealed(9, "S01.2"),
    // 签收核对打回 S01.1：那一段重新打开，它自己那条通过结论留史但作废，条目保持交付
    { v: 9, at: T(10), k: "review.log", s: null, scope: "session", by: "qa", verdict: "fail", rework: ["S01.1"], why: "记录说错了", brief: "all.md", briefDigest: "c".repeat(64) },
    done(11, "T1"),
  ];
  const old = fold(base);
  // 签收核对把它那条结论作废了：这一段回到没人判过的样子，不是「结论旧了」。
  assert.equal(reviewState(config, old.sessions[0], old.sessions[0].segments[0]), "missing");
  assert.equal(nextAction(old, config).what, "落结论", "清单还在手上、没人回答：这一步是落结论，不是再发一份");
  const fresh = fold([...base,
    { v: 6, at: T(12), k: "review.brief", s: null, segment: "S01.1", brief: "S01.1-2.md", briefDigest: "d".repeat(64) },
  ]);
  const step = nextAction(fresh, config);
  assert.equal(step.what, "落结论");
  // 这一步是哪一件事由 kind 说（"verdict-missing-start"），那句话怎么写由 what 说。
  // 板面按 kind 决定开哪一屏：拿中文名词当枚举，改一个字的说法就会让屏静悄悄开错。
  assert.equal(step.kind, "verdict-missing-fresh");
  assert.match(step.text, /S01\.1-2\.md/);
  assert.match(step.command, /--verdict pass/);
});

// 期审不重判条目：段里的每条标准只判一次。期审的清单列的是各段的结局与这一期的目的，
// 它要的是另一个问题，不是把段审再过一遍。
test("the period judgement asks a different question, not a second pass over the items", () => {
  const doc = fold([
    turn(1), goal(2),
    add(3, "T1", ["core/a.mjs"]), done(4, "T1"), sealed(5),
    ...periodPass(6),
  ]);
  const session = doc.sessions[0];
  assert.equal(session.reviews.filter((one) => one.scope === "session").length, 1);
  assert.equal(session.reviews.filter((one) => one.scope === "segment").length, 1);
  const period = session.reviews.find((one) => one.scope === "session");
  assert.deepEqual(period.results ?? [], [], "期审没有按条判定");
  assert.equal(nextAction(doc, config).what, "签收");
});

// 段审的启动权归 agent：条件满足就自己出清单，拿不准才问人。第 51 版起审查是可选工具，
// fail 点名的条目先要重新交付；重交之后段自己关上，下一步是签收，不再等一份新清单。
test("a failed segment hands its next move to the executor, not to the panel", () => {
  const sheet = (n, extra = {}) => ({
    v: 43, at: T(n), k: "review.log", s: null, segment: "S01.1", by: "s1-r1", via: "reviewer",
    verdict: "fail", rework: ["T1"], why: "没做到", findings: [],
    results: [{ id: "T1", verdict: "unmet", note: "没做到" }], ...extra,
  });
  // 点名的那条回到未做：下一步是作者把它交出来（不是去面板上按）。
  const failed = fold([turn(1), goal(2), add(3, "T1", ["core/a.mjs"]), done(4, "T1"), sheet(7)]);
  const step = nextAction(failed, config);
  assert.equal(step.who, "agent", "补交是 agent 的活");
  assert.equal(step.what, "交付");
  assert.match(String(step.command), /deed submit/u, "给的是命令，不是「去面板按」");
  // 重新交付之后活都有了着落：审查是可选的，下一步直接是签收。
  const again = fold([turn(1), goal(2), add(3, "T1", ["core/a.mjs"]), done(4, "T1"), sheet(7), done(8, "T1")]);
  assert.equal(nextAction(again, config).who, "user");
  assert.equal(nextAction(again, config).what, "签收");
});
test("the next step names one actor and one action", () => {
  assert.equal(nextAction(fold([]), config).who, "agent");
  // 有一轮原文、还没写主线：先把这一轮定下来的说成一格（四格是讨论的产物）。
  assert.equal(nextAction(fold([turn(1)]), config).what, "把这一轮定下来的说成一格");
  const briefed = fold([turn(1), { v: 43, at: T(2), k: "decision", s: null, target: "main", text: "这一轮要定的事", by: "agent" }]);
  assert.equal(nextAction(briefed, config).what, "开段", "主线写了就往下走");
  const todo = fold([turn(1), add(2, "T1", ["docs/a.md"])]);
  assert.equal(nextAction(todo, config).who, "agent");
  assert.match(nextAction(todo, config).text, /T1/);
  const unreviewed = fold([turn(1), add(2, "T1", ["core/x.mjs"]), done(3, "T1")]);
  // 审查是可选工具：活都交了就先去签收，不再把「出清单」当成必经的下一步（§17.3）。
  assert.equal(nextAction(unreviewed, config).who, "user");
  assert.equal(nextAction(unreviewed, config).what, "签收");
  assert.match(nextAction(unreviewed, config).command, /deed sign /);
  // 一段的期不另出期审：那一段的结论就是这一期的样子，下一步直接签收。
  const judged = fold([turn(1), add(2, "T1", ["docs/a.md"]), done(3, "T1"), pass(4)]);
  assert.equal(nextAction(judged, config).what, "签收", "一段的期判过就走签收");
  // 三段起才有「这一期做成的样子」可以判。
  const big = fold([
    turn(1), add(2, "T1", ["docs/a.md"]), done(3, "T1"), pass(4),
    add(5, "T2", ["docs/b.md"]), done(6, "T2"), pass(7, "S01.2"),
    add(8, "T3", ["docs/c.md"]), done(9, "T3"), pass(10, "S01.3"),
  ]);
  assert.equal(nextAction(big, config).what, "开始期审", "三段了，下一步是这一期做成的样子");
  assert.equal(nextAction(big, config).who, "agent", "出期审清单也是 agent 的判断（第 43 版）");
  assert.match(nextAction(big, config).command, /deed review --all/u);
  const afterPeriod = fold([
    turn(1), add(2, "T1", ["docs/a.md"]), done(3, "T1"), pass(4),
    add(5, "T2", ["docs/b.md"]), done(6, "T2"), pass(7, "S01.2"),
    add(8, "T3", ["docs/c.md"]), done(9, "T3"), pass(10, "S01.3"), ...periodPass(12),
  ]);
  assert.equal(nextAction(afterPeriod, config).what, "签收");
});

// 守卫的语义要直接写下来：只删东西的交付指着它动过的那条路径，不算「什么也没指着」。
// 不写这条，两条删除用例删掉之后这半条守卫就没有任何用例看着（上一轮 T60 就是这么漏的）。
test("a delivery that points at nothing is told apart from one that points at a path it removed", () => {
  assert.equal(pointsAtNothing({ files: [], changed: [] }), true, "什么都没指");
  assert.equal(pointsAtNothing({}), true, "老形状里什么都没有");
  assert.equal(pointsAtNothing(null), true, "还没有交付：调用点不必先记得判空");
  assert.equal(pointsAtNothing({ changed: ["docs/gone.md"] }), false, "删掉一条路径也算指着它");
  assert.equal(pointsAtNothing({ path: "docs/a.md" }), false, "老账本里记下的那条路径");
  assert.equal(pointsAtNothing({ files: [{ path: "docs/a.md" }] }), false, "记下了一组路径");
});

// 旧账本里那句整期上的不合格照读：它点名的段重新打开，段里的条目保持交付。
// 但它回答的是当年那道"签收核对"，不是今天的期审：它挡不了签收，也不算期审过。
test("signing does not wait for a period review: the segments closing is the whole condition", () => {
  const doc = fold([turn(1), goal(2), add(3, "T1", ["docs/a.md"]), done(4, "T1", "docs/a.md"), sealed(5, "S01.1")]);
  assert.deepEqual(signBlockers(doc, doc.sessions[0], config), [], "各段都关了、每条都有着落，就签得动；期审是可选的");
});

test("an old period verdict is history: the segment it named reopens, nothing else", () => {
  const whole = (n, verdict, rework) => ({ v: 9, at: T(n), k: "review.log", s: null, scope: "session", by: "qa",
    verdict, brief: "all-" + n + ".md", briefDigest: "a".repeat(64),
    ...(verdict === "fail" ? { rework, why: "那一段的结论没对上这一期" } : {}) });
  const doc = fold([turn(1), goal(2),
    add(3, "T1", ["core/a.mjs"]), done(4, "T1", "core/a.mjs"), sealed(5, "S01.1"),
    add(6, "T2", ["core/b.mjs"]), done(7, "T2", "core/b.mjs"), sealed(8, "S01.2"),
    add(9, "T3", ["core/c.mjs"]), done(10, "T3", "core/c.mjs"), sealed(11, "S01.3"),
    whole(12, "fail", ["S01.1"]),
  ]);
  assert.equal(doc.sessions[0].segments[0].closedAt, null, "被点名的段重开了");
  const reopened = fold([...[turn(1), goal(2),
    add(3, "T1", ["core/a.mjs"]), done(4, "T1", "core/a.mjs"), sealed(5, "S01.1"),
    add(6, "T2", ["core/b.mjs"]), done(7, "T2", "core/b.mjs"), sealed(8, "S01.2"),
    add(9, "T3", ["core/c.mjs"]), done(10, "T3", "core/c.mjs"), sealed(11, "S01.3"),
    whole(12, "fail", ["S01.1"])],
    { v: 18, at: T(13), k: "review.log", s: null, segment: "S01.1", by: "qa2", verdict: "pass", brief: "b.md", briefDigest: "a".repeat(64), findings: [] },
  ]);
  assert.deepEqual(signBlockers(reopened, reopened.sessions[0], config), [], "段重新判过就够了：期审是可选的，不挡签收");
  assert.equal(nextAction(reopened, config).what, "开始期审");
});

// 清单、state 与面板印的是同一个顺序：先按 先后，没写的排后面。
test("tasks are read in the order they were given, and the ones without one come after", () => {
  const tasks = [
    { id: "T3", order: 2 },
    { id: "T1", order: null },
    { id: "T2", order: 1 },
  ];
  assert.deepEqual(byOrder(tasks).map((one) => one.id), ["T2", "T3", "T1"]);
});

// T97：期审清单发出那一刻已有的段才算它的范围；之后预备段里新加的活、新的交付不让它过期。
test("a period brief goes stale only for segments that existed when it went out", () => {
  const at = "2026-01-02T01:00:00Z";
  const make = () => ({
    segments: [
      { id: "S01.1", openedAt: "2026-01-01T00:00:00Z", closedAt: "2026-01-01T12:00:00Z" },
      { id: "S01.2", plannedAt: "2026-01-02T02:00:00Z", openedAt: "2026-01-02T02:00:00Z", closedAt: null },
    ],
    briefs: [{ scope: "session", at, answeredBy: null }],
    reviews: [{ scope: "session", at, v: 20, verdict: "pass", voidedAt: null }],
    tasks: [
      { id: "T1", segment: "S01.1", status: "done" },
      { id: "T2", segment: "S01.2", status: "done" },
    ],
  });
  assert.equal(stalePeriod(make()), false, "发出之后什么都没动：结论还是这一期的");

  // 发出之后预备段（S01.2，发出那一刻还不存在）里又加活、又交付：不让这一期作废。
  const later = make();
  later.tasks.push({ id: "T3", segment: "S01.2", status: "done" });
  assert.equal(stalePeriod(later), false, "新段里的新活不算这一期变了");

  // 但那一份结论若是对**当时已有**的段下的（且在这之后），这一期就变了。
  const touched = make();
  touched.reviews.push({ scope: "segment", segment: "S01.1", at: "2026-01-02T03:00:00Z" });
  assert.equal(stalePeriod(touched), true, "已有段在发出之后又落了结论");
});

// 判过之后这一段又有了新活：那份结论判的不是现在的内容，"等你判决"这句话就不成立——
// 下一步是把新活做完、再出一份清单，而不是让一个人去判一份已经不对的东西。
test("a pass that the segment has outgrown asks for the new work, not for a judgement", () => {
  const doc = fold([
    turn(1), goal(2), add(3, "T1", ["core/fold.mjs"]), done(4, "T1"),
    { v: 35, at: T(5), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "pass", brief: "b.md", findings: [], results: [{ id: "T1", verdict: "met" }] },
    { v: 1, at: T(6), k: "task.add", s: null, id: "T2", title: "T2", criteria: "c", files: ["core/rules.mjs"] },
  ]);
  const step = nextAction(doc, config);
  assert.equal(step.who, "agent");
  assert.equal(step.what, "交付", "先做新的一条");
  assert.match(step.text, /T2/u);
});

// 清单一变就换，会把审查者手上的活反复作废：一份也判不完，作者每交一条就换一份。
// 清单是一份固定的卷子——不在这份卷子上的条目是下一份的事。
test("a new entry does not invalidate the sheet in the reviewer's hands", () => {
  const ledger = [
    turn(1), goal(2), add(3, "T1", ["core/fold.mjs"]), done(4, "T1"),
    { v: 36, at: T(5), k: "review.brief", s: null, segment: "S01.1", by: "agent", brief: "s1.md", guide: "s1-reviewer.md", tasks: ["T1"] },
    { v: 1, at: T(6), k: "task.add", s: null, id: "T2", title: "T2", criteria: "c", files: ["core/rules.mjs"] },
    { v: 1, at: T(7), k: "task.done", s: null, id: "T2", evidence: "ran", by: "agent", digest: "b".repeat(64), digestPath: "core/rules.mjs", changed: ["core/rules.mjs"], bytes: { "core/rules.mjs": 100 } },
  ];
  const doc = fold(ledger);
  const session = doc.sessions[0];
  assert.equal(sheetHolds(session, session.segments[0]), true, "卷子上的 T1 没动过，这份清单还算数");
  assert.equal(freshBrief(session, session.segments[0]).brief, "s1.md", "手上还是那一份，不另出一份");
  // 结论回答的是它那份清单：T2 是清单发出之后才加进来的，不在这份判定里——
  // 它既不把结论顶掉，也不被这份结论算作"已经审过"。它等下一份清单。
  const judged = fold([...ledger, { v: 35, at: T(8), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "pass", brief: "s1.md", findings: [], results: [{ id: "T1", verdict: "met" }] }]);
  assert.equal(verdictStands(judged.sessions[0], judged.sessions[0].segments[0]), true, "清单上的 T1 判过了，这份结论就立得住");
});

// 结论一落就把上一份的逐条判定全作废，会让"判过的不再判"永远不成立：
// 作废的是"这一段现在由谁说了算"，不是"当初那一条判成什么"。
test("per-item judgements outlive the conclusion that was superseded", () => {
  const brief = (n, name, tasks) => ({ v: 36, at: T(n), k: "review.brief", s: null, segment: "S01.1", by: "agent", brief: name, guide: name + "-r.md", tasks });
  const log = (n, results, brief) => ({ v: 35, at: T(n), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "pass", brief, findings: [], results });
  const ledger = [
    turn(1), goal(2), add(3, "T1", ["core/fold.mjs"]), add(4, "T2", ["core/rules.mjs"]), done(5, "T1"), done(6, "T2"),
    brief(7, "a.md", ["T1", "T2"]),
    log(8, [{ id: "T1", verdict: "met" }, { id: "T2", verdict: "met" }], "a.md"),
    { v: 1, at: T(9), k: "task.done", s: null, id: "T2", evidence: "改了一版", by: "agent", digest: "b".repeat(64), digestPath: "core/rules.mjs", changed: ["core/rules.mjs"], bytes: { "core/rules.mjs": 90 } },
    brief(10, "b.md", ["T2"]),
    log(11, [{ id: "T2", verdict: "met" }], "b.md"),
  ];
  const doc = fold(ledger);
  const session = doc.sessions[0];
  const t1 = session.tasks.find((one) => one.id === "T1");
  const t2 = session.tasks.find((one) => one.id === "T2");
  assert.equal(settledSince(session, t1)?.verdict, "met", "T1 没动过：它那一判还在，第二份清单不必展开它");
  assert.equal(settledSince(session, t2)?.verdict, "met", "T2 改过之后又被判了，新判定算数");
  // 被推翻才是"判错了"：那一判不能再沿用。
  const overturned = fold([
    ...ledger,
    { v: 1, at: T(12), k: "review.overturn", s: null, review: "R2", why: "这判不对", by: "user" },
  ]).sessions[0];
  assert.equal(settledSince(overturned, overturned.tasks.find((one) => one.id === "T2")), null, "被推翻的那一判不再沿用");
});

// 先判 pass 再判 fail：不合格把这一段交回执行。段头还挂着 pass 的话，
// 冻结、判决按钮、签收差三处会一起说错话（今天就是被这一格挡住的）。
test("a fail after a pass takes the segment back into execution, not into judgement", () => {
  const ledger = [
    turn(1), goal(2), add(3, "T1", ["core/fold.mjs"]), done(4, "T1"),
    { v: 36, at: T(5), k: "review.brief", s: null, segment: "S01.1", by: "agent", brief: "a.md", guide: "a-r.md", tasks: ["T1"] },
    { v: 35, at: T(6), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "pass", brief: "a.md", findings: [], results: [{ id: "T1", verdict: "met" }] },
    { v: 36, at: T(7), k: "review.brief", s: null, segment: "S01.1", by: "agent", brief: "b.md", guide: "b-r.md", tasks: ["T1"] },
    { v: 35, at: T(8), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "fail", brief: "b.md", findings: [], rework: ["T1"], why: "没过", results: [{ id: "T1", verdict: "unmet" }] },
  ];
  const session = fold(ledger).sessions[0];
  const seg = session.segments[0];
  assert.equal(seg.verdict, null, "段头不再挂 pass");
  assert.equal(onTheSheet(session, "S01.1", "T1"), false, "清单已经回答过，这一段不再冻着");
});

// 一次不合格之后立刻再出一份清单，判的是同一批字节、同一个问题：审查者一个接一个起，
// 作者被一次次叫醒，中间没人改过东西。出清单要有理由——自上一份结论以来这一段变过。
test("a fail without new work does not summon another sheet", () => {
  const ledger = [
    turn(1), goal(2), add(3, "T1", ["core/fold.mjs"]), done(4, "T1"),
    { v: 36, at: T(5), k: "review.brief", s: null, segment: "S01.1", by: "agent", brief: "a.md", guide: "a-r.md", tasks: ["T1"] },
    { v: 35, at: T(6), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "fail", brief: "a.md", findings: [], rework: ["T1"], why: "没过", results: [{ id: "T1", verdict: "unmet" }] },
  ];
  const doc = fold(ledger);
  assert.equal(reviewDue(doc, config), null, "没有新改动：不出清单，该动手的是作者");
  const moved = fold([...ledger, { v: 1, at: T(7), k: "task.done", s: null, id: "T1", evidence: "改了一版", by: "agent", digest: "c".repeat(64), digestPath: "core/fold.mjs", changed: ["core/fold.mjs"], bytes: { "core/fold.mjs": 90 } }]);
  assert.equal(reviewDue(moved, config)?.needs, "brief", "改过之后才出清单");
});

// T173：一段一条交付都没有（三条全放弃），那不是「要审」的段——出清单只是让审查者
// 去读「这一段什么也没做」。可判的东西只有一种：有交付，或者有结论在案要落回来。
// 这一条用例盯的是三处口径一致：reviewable 说 false，reviewDue 说没有，下一步不是起审查。
test("a segment with nothing delivered is not something to review", () => {
  const drop = (n, id) => ({ v: 1, at: T(n), k: "task.drop", s: null, id, why: "改主意不做了", by: "agent" });
  const all = fold([turn(1), add(2, "T1", ["src/a.mjs"]), add(3, "T2", ["src/b.mjs"]), add(4, "T3", ["src/c.mjs"]),
    drop(5, "T1"), drop(6, "T2"), drop(7, "T3")]);
  const segment = all.sessions[0].segments[0];
  assert.equal(reviewable(all.sessions[0], segment), false, "一条交付都没有：没有可判的东西");
  assert.equal(reviewDue(all, config), null, "没人该被叫起来审这一段");
  // 三条全放弃也是着落：段自己关了，下一步是签收，不是再出一份没人答的卷子。
  assert.equal(settledSegment(all.sessions[0], segment), true, "活都有着落：段关了（旧行没重算 closedAt，今日读法看 settledSegment）");
  assert.match(nextAction(all, config).command, /deed sign/, "下一步是签收，不该是起审查");

  // 有交付的那一段照常要审：这一条防的是"把不审的规矩用宽了"。
  const delivered = fold([turn(1), add(2, "T1", ["src/a.mjs"]), done(3, "T1")]);
  assert.equal(reviewable(delivered.sessions[0], delivered.sessions[0].segments[0]), true);
});

// T175：签收差按「指着点什么」算。一条交付写了「期望：命令 => 要看到的话」，submit 记账前
// 真跑过，它指着的东西就在那里——不该因为没改文件就被拦在签收外面。
test("a delivery that only carries an expectation still points at something", () => {
  const expecting = (n, id) => ({
    v: 36, at: T(n), k: "task.done", s: null, id, evidence: "跑了", by: "agent",
    expects: [{ command: "node -e 0", want: "0" }],
  });
  const doc = fold([turn(1), add(2, "T1", ["src/a.mjs"]), expecting(3, "T1")]);
  const segment = doc.sessions[0].segments[0];
  assert.equal(unpinned(doc.sessions[0], segment).length, 0, "它指着一条当场能跑出来的现象");
  assert.deepEqual(pinStopFull(config, doc.sessions[0]), [], "签收差里没有它");
  const bare = fold([turn(1), add(2, "T1", ["src/a.mjs"]), { v: 1, at: T(3), k: "task.done", s: null, id: "T1", evidence: "跑了", by: "agent" }]);
  assert.equal(unpinned(bare.sessions[0], bare.sessions[0].segments[0]).length, 1, "什么也没指着的那条仍被拦");
});

// T181：清单一份一份往上长，每份都从头列一遍封存过的段，读的人就找不到当前这一段。
// 最近封存的那一段还带着条目号，更早的只留个数。
test("the draft keeps the last closed segment and only counts the ones before it", () => {
  const one = (id, status, segment, order) => ({ id, title: id, status, segment, criteria: "c", order, evidence: [] });
  const out = draft({
    goal: { text: "把这一期做完" },
    segments: [
      { id: "S01.1", closedAt: T(5), plannedAt: T(0), verdict: "pass" },
      { id: "S01.2", closedAt: T(6), plannedAt: T(0), verdict: "pass" },
      { id: "S01.3", closedAt: null, plannedAt: null, verdict: null },
    ],
    tasks: [one("T1", "accepted", "S01.1", 1), one("T2", "accepted", "S01.2", 2), one("T3", "todo", "S01.3", 3)],
  });
  assert.match(out, /更早封存 1 段（不再过目）：S01\.1 1/u, "更早的段压成一行数");
  assert.match(out, /最近封存 · S01\.2：T2/u, "最近封存的那一段还带着条目");
  assert.match(out, /## 段 S01\.3/u, "当前这一段照常展开");
  assert.equal(out.includes("## 段 S01.1"), false, "更早的段不再展开成一节");
});
