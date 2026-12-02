import test from "node:test";
import assert from "node:assert/strict";
import { fold } from "../core/fold.mjs";
import { settledSince } from "../core/policy/review/settled-result.mjs";
import { onTheSheet } from "../core/facts/sheet.mjs";
import { awaitingJudgement } from "../core/facts/review.mjs";
import { byOrder, pointsAtNothing, unpinned } from "../core/policy/task.mjs";
import { freshBrief, sheetHolds } from "../core/policy/review/brief.mjs";
import { reviewDue } from "../core/policy/review/due.mjs";
import { verdictStands } from "../core/policy/review/stands.mjs";
import { needsReview, reviewable } from "../core/policy/review/gate.mjs";
import { reviewOf } from "../core/policy/review/verdict.mjs";
import { reviewState } from "../core/policy/review/state.mjs";
import { stalePeriod } from "../core/policy/period.mjs";
import { nextAction } from "../core/policy/step.mjs";
import { frontOf, reading } from "../core/policy/session.mjs";
import { sealBlockers } from "../core/policy/sign/seal.mjs";
import { signBlockers } from "../core/policy/sign/blockers.mjs";
import { pinStop as pinStopFull } from "../core/policy/sign/pin-stop.mjs";
import { draft } from "../cli/plan.mjs";

const config = { review: { required: ["src/**", "core/**", "apps/**"], exempt: ["docs/**", "*.md"] } };
// 期审：段都关了之后，这一期做成的样子还要有人判。它记在整期上，判的不是条目。
const periodPass = (n, by = "period-1") => [
  { v: 20, at: T(n), k: "review.brief", s: null, scope: "session", goal: "这一期做成什么", by, brief: "period-1.md", briefDigest: "e".repeat(64) },
  { v: 20, at: T(n + 1), k: "review.log", s: null, scope: "session", by, verdict: "pass", brief: "period-1.md", briefDigest: "e".repeat(64), findings: [] },
];
const PERIOD_OWED = "S01 还没有期审：各段都关了，但这一期做成的样子还没有人判（deed review --all）";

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

test("an empty period reads as discussing, a delivered batch as executing, a judged one as accepting", () => {
  assert.equal(reading(fold([])), "idle");
  assert.equal(reading(fold([turn(1)])), "discuss");
  assert.equal(reading(fold([turn(1), add(2, "T1")])), "execute");
  assert.equal(reading(fold([turn(1), add(2, "T1"), done(3, "T1"), pass(4)])), "accept");
});

test("review is required by where a task touched, and undeclared land is disputed land", () => {
  const of = (files) => {
    const session = fold([turn(1), add(2, "T1", files)]).sessions[0];
    return needsReview(config, session, session.segments[0]);
  };
  assert.equal(of(["docs/a.md"]), false);
  assert.equal(of(["README.md"]), false, "根上的 markdown 也算文档");
  assert.equal(of(["notes/x.md"]), false, "*.md 在任何层级都匹配 markdown");
  assert.equal(of(["core/fold.mjs"]), true);
  assert.equal(of(["notes/x.txt"]), true, "没被 exempt 覆盖过的路径要审");
  assert.equal(of([]), true, "没声明路径，就按要审算");
});

// The path a person types and the path a rule sees must be the same path.
test("paths are normalised before they are matched, and an escaping path is never exempt", () => {
  const of = (files) => {
    const session = fold([turn(1), add(2, "T1", files)]).sessions[0];
    return needsReview(config, session, session.segments[0]);
  };
  assert.equal(of(["src\\a.mjs"]), true, "Windows 反斜杠也认得");
  assert.equal(of(["./docs/a.md"]), false);
  assert.equal(of(["docs/../core/fold.mjs"]), true, "绕过 exempt 的写法按要审算");
  assert.equal(of(["C:/Users/x/core/fold.mjs"]), true);
});

test("a segment that needs review cannot be sealed before the verdict lands", () => {
  const doc = fold([turn(1), add(2, "T1", ["core/fold.mjs"]), done(3, "T1")]);
  const session = doc.sessions[0];
  assert.equal(reviewState(config, session, session.segments[0]), "missing");
  assert.deepEqual(sealBlockers(config, session, session.segments[0]), [
    "这一段按审查设置要审：结局得由审查者的结论落（deed review --segment S01.1）",
  ]);
  // 免审段才封得动；要审的那段被封，就是没人看过它却算过了。
  const exempt = fold([turn(1), add(2, "T1", ["docs/a.md"]), done(3, "T1", "docs/a.md")]);
  assert.deepEqual(sealBlockers(config, exempt.sessions[0], exempt.sessions[0].segments[0]), []);
});

test("a failing review keeps the segment shut until something changes", () => {
  const doc = fold([turn(1), add(2, "T1", ["core/fold.mjs"]), done(3, "T1"), verdict(4, "fail")]);
  const session = doc.sessions[0];
  assert.equal(reviewState(config, session, session.segments[0]), "fail");
  assert.equal(sealBlockers(config, session, session.segments[0]).includes("这一段已经有审查结论：结局由那份结论定（要改就开新一期）"), true);
});

// A reviewer who looks and says no is not overruled by a glob.
test("a failing verdict counts even where review was not required", () => {
  const doc = fold([turn(1), add(2, "T1", ["docs/a.md"]), done(3, "T1", "docs/a.md"), verdict(4, "fail")]);
  const session = doc.sessions[0];
  assert.equal(reviewState(config, session, session.segments[0]), "fail");
  assert.equal(sealBlockers(config, session, session.segments[0]).some((one) => one.includes("要改就开新一期")), true);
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

// 免审的段没人会来审，所以它等的是封存，不是"审查通过"——同一句话放在这里就是假话。
test("a segment the gate says not to review waits to be sealed, not to be reviewed", () => {
  const doc = fold([
    turn(1),
    add(2, "T1", ["docs/a.md"]),
    { v: 1, at: T(3), k: "task.done", s: null, id: "T1", evidence: "ran", by: "agent", digest: "a".repeat(64), digestPath: "docs/a.md", changed: [], bytes: { "docs/a.md": 100 } },
  ]);
  assert.deepEqual(signBlockers(doc, doc.sessions[0], config), [
    `S01.1 还没有封存（审查设置说这一段不用审：deed review --segment S01.1 --skip --why "凭什么不审" 记下凭什么）`,
  ]);
});

test("signing waits for the judgement and the period review", () => {
  const delivered = fold([turn(1), add(2, "T1", ["docs/a.md"]), done(3, "T1", "docs/a.md")]);
  assert.deepEqual(signBlockers(delivered, delivered.sessions[0], config), [
    'S01.1 还没有封存（审查设置说这一段不用审：deed review --segment S01.1 --skip --why "凭什么不审" 记下凭什么）',
  ]);
  // 只有三段以上的期才另出期审：一段、两段的期，那几段的结论回答的就是这一期做成的样子。
  const one = fold([turn(1), add(2, "T1", ["docs/a.md"]), done(3, "T1", "docs/a.md"), pass(4)]);
  assert.deepEqual(signBlockers(one, one.sessions[0], config), [], "一段的期：判过就能签");
  const two = fold([
    turn(1), add(2, "T1", ["docs/a.md"]), done(3, "T1", "docs/a.md"), pass(4),
    add(5, "T2", ["docs/b.md"]), done(6, "T2", "docs/b.md"), pass(7, "S01.2"),
  ]);
  assert.deepEqual(signBlockers(two, two.sessions[0], config), [], "两段的期也不另出期审");
  const three = fold([
    turn(1), add(2, "T1", ["docs/a.md"]), done(3, "T1", "docs/a.md"), pass(4),
    add(5, "T2", ["docs/b.md"]), done(6, "T2", "docs/b.md"), pass(7, "S01.2"),
    add(8, "T3", ["docs/c.md"]), done(9, "T3", "docs/c.md"), pass(10, "S01.3"),
  ]);
  assert.deepEqual(signBlockers(three, three.sessions[0], config), [PERIOD_OWED], "三段起了，才谈这一期做成的样子");
  const judged = fold([
    turn(1), add(2, "T1", ["docs/a.md"]), done(3, "T1", "docs/a.md"), pass(4),
    add(5, "T2", ["docs/b.md"]), done(6, "T2", "docs/b.md"), pass(7, "S01.2"),
    add(8, "T3", ["docs/c.md"]), done(9, "T3", "docs/c.md"), pass(10, "S01.3"), ...periodPass(12),
  ]);
  assert.deepEqual(signBlockers(judged, judged.sessions[0], config), [], "期审过了才轮到签收");
});

// 段封了不等于这一期过完了：期审判的是另一件事——这一期做成的样子、各段之间说不说得通。
// 签收压在期审后面。
test("the last segment closed is not the end: the period still needs its own judgement", () => {
  const doc = fold([
    turn(1), goal(2),
    add(3, "T1", ["core/a.mjs"]), done(4, "T1"), sealed(5),
    add(6, "T2", ["core/b.mjs"]), done(7, "T2"), sealed(8, "S01.2"),
    add(9, "T3", ["core/c.mjs"]), done(10, "T3"), sealed(11, "S01.3"),
  ]);
  assert.deepEqual(signBlockers(doc, doc.sessions[0], config), [PERIOD_OWED]);
  assert.equal(nextAction(doc, config).what, "开始期审");
  const after = fold([
    turn(1), goal(2),
    add(3, "T1", ["core/a.mjs"]), done(4, "T1"), sealed(5),
    add(6, "T2", ["core/b.mjs"]), done(7, "T2"), sealed(8, "S01.2"),
    add(9, "T3", ["core/c.mjs"]), done(10, "T3"), sealed(11, "S01.3"),
    ...periodPass(13),
  ]);
  assert.deepEqual(signBlockers(after, after.sessions[0], config), []);
  assert.equal(nextAction(after, config).what, "签收");
  // 旧账本里那条整期结论（第 9 版写的）不算期审：它回答的是当年那道签收核对。
  const withOldVerdict = fold([
    turn(1), goal(2),
    add(3, "T1", ["core/a.mjs"]), done(4, "T1"), sealed(5),
    add(6, "T2", ["core/b.mjs"]), done(7, "T2"), sealed(8, "S01.2"),
    add(9, "T3", ["core/c.mjs"]), done(10, "T3"), sealed(11, "S01.3"),
    { v: 9, at: T(12), k: "review.log", s: null, scope: "session", by: "qa", verdict: "pass", brief: "all.md", briefDigest: "a".repeat(64), findings: [] },
  ]);
  assert.deepEqual(signBlockers(withOldVerdict, withOldVerdict.sessions[0], config), [PERIOD_OWED], "旧结论不作数");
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

// 段审的启动权归 agent：条件满足就自己出清单，拿不准才问人。这句规矩在 fail 之后
// 重开时曾经漏着——座位写着 user、命令写着 deed panel，于是"下一步"看起来像在等人按。
test("a failed segment hands its next sheet to the agent, not to the panel", () => {
  const sheet = (n, extra = {}) => ({
    v: 43, at: T(n), k: "review.log", s: null, segment: "S01.1", by: "s1-r1", via: "reviewer",
    verdict: "fail", rework: ["T1"], why: "没做到", findings: [],
    results: [{ id: "T1", verdict: "unmet", note: "没做到" }], ...extra,
  });
  // 点名的条目重新交付之后，这一步才叫「重开清单」；还没重交时是先交付（另一条用例管那个）。
  const doc = fold([turn(1), goal(2), add(3, "T1", ["core/a.mjs"]), done(4, "T1"), sheet(7), done(8, "T1")]);
  const step = nextAction(doc, config);
  assert.equal(step.who, "agent", "重开清单是 agent 的活：它自己判断");
  assert.match(String(step.command), /deed review --segment S01\.1/u, "给的是命令，不是「去面板按」");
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
  // 第 42 版起出清单是 agent 自己判断的事：条件满足就出，拿不准再问人。
  assert.equal(nextAction(unreviewed, config).who, "agent");
  assert.equal(nextAction(unreviewed, config).what, "开始审查");
  assert.match(nextAction(unreviewed, config).command, /deed review --segment /);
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
// 两段都由 deed review --skip 封的期也一样：没人需要写的东西，不该有人等到它。
test("a period whose segments all sat out review signs without anything else", () => {
  const seal = (n, segment) => ({ v: 5, at: T(n), k: "segment.seal", s: null, segment, why: "只动了文档", by: "agent" });
  const doc = fold([
    turn(1), goal(2),
    add(3, "T1", ["docs/a.md"]),
    { v: 1, at: T(4), k: "task.done", s: null, id: "T1", evidence: "ran", by: "agent", digest: "a".repeat(64), digestPath: "docs/a.md", changed: [], bytes: { "docs/a.md": 100 } },
    seal(5, "S01.1"),
    add(6, "T2", ["docs/b.md"]),
    { v: 1, at: T(7), k: "task.done", s: null, id: "T2", evidence: "ran", by: "agent", digest: "a".repeat(64), digestPath: "docs/b.md", changed: [], bytes: { "docs/b.md": 100 } },
    seal(8, "S01.2"),
    add(9, "T3", ["docs/c.md"]),
    { v: 1, at: T(10), k: "task.done", s: null, id: "T3", evidence: "ran", by: "agent", digest: "a".repeat(64), digestPath: "docs/c.md", changed: [], bytes: { "docs/c.md": 100 } },
    seal(11, "S01.3"),
  ]);
  const session = doc.sessions[0];
  assert.deepEqual(signBlockers(doc, session, config), [PERIOD_OWED], "免审的段也一样要有人判这一期");
  assert.equal(nextAction(doc, config).what, "开始期审");
});
// 免审只看路径：全落在免审路径上才免，有一条不在就要审。
// 这里原来还有三把规模尺（文件数 > 5、字节 > 20000、跨 > 2 个顶层目录）：这个账本里
// 一次也没命中过（所有免审都是 docs/** 与 *.md 给的）。阈值撤掉了，要按规模审就写 review.required。
test("a change sits out review only when every path is on the exempt list", () => {
  const of = (changed) => {
    const session = fold([
      turn(1), add(2, "T1"),
      { v: 44, at: T(3), k: "task.done", s: null, id: "T1", evidence: "ran", by: "agent",
        files: [{ path: "docs/a.md" }], changed },
    ]).sessions[0];
    return needsReview(config, session, session.segments[0]);
  };
  assert.equal(of(["docs/a.md", "docs/b.md"]), false, "全在免审路径上");
  assert.equal(of(["docs/a.md", "core/b.mjs"]), true, "有一条不在免审路径上就要审");
});

// 审查设置后来写细了，不回头改写已经封过的段：封存那一刻的决定留在账本上。
// 少了这一条，一次收紧就能把「全部免审」的期重新算成要审，
// 而签收清单里同时写着「没经过审查」——两句话互相打脸。
test("a segment sealed before the gate got stricter is not pulled back into review", () => {
  const seal = (n, segment) => ({ v: 5, at: T(n), k: "segment.seal", s: null, segment, why: "只动了文档", by: "agent" });
  // 收紧之后 docs/a.md 不在免审名单上：没有那道守卫，它就该被审——
  // 这样这条用例守的是守卫本身，不是「没称过字节一律要审」那条路。
  const weighed = (n, id, path, size) => ({ v: 1, at: T(n), k: "task.done", s: null, id, evidence: "ran", by: "agent",
    digest: "a".repeat(64), digestPath: path, changed: [path], bytes: { [path]: size } });
  const doc = fold([
    turn(1), goal(2),
    add(3, "T1", ["docs/a.md"]),
    weighed(4, "T1", "docs/a.md", 92160),
    seal(5, "S01.1"),
    add(6, "T2", ["docs/b.md"]),
    weighed(7, "T2", "docs/b.md", 100),
    seal(8, "S01.2"),
    add(9, "T3", ["docs/c.md"]),
    weighed(10, "T3", "docs/c.md", 100),
    seal(11, "S01.3"),
  ]);
  const session = doc.sessions[0];
  const [first, second] = session.segments;
  // 「收紧」用一个不会过时的装置：把 docs/** 加进必审名单。
  // 从前这里写的是 size: {bytes: 1000}；规模阈值撤掉之后，那个装置会无声地失效。
  const tight = { ...config, review: { ...config.review, required: [...config.review.required, "docs/**"] } };
  assert.equal(needsReview(tight, session, first), false, "封过就不重算：账本上那句「不用审」还算数");
  assert.equal(needsReview(tight, session, second), false);
  // 反向确认装置成立：同样一份交付，不封的话今天就要审。
  assert.equal(needsReview(tight, session, { ...first, closedAt: undefined, sealedBy: null }), true, "不封就要审");
  assert.equal(reviewState(tight, session, first), "exempt");
  // 守卫读的是「真写下过一次封存」，所以两个字段都要当着：sealedBy 有名字、
  // closedAt 是那一刻。少了 closedAt 就不算封过——而且这个形状不是手改账本才有的：
  // 旧账本里那句整期上的不合格把它点回来时，fail 分支就留着 sealedBy、把 closedAt 清成 null。
  assert.equal(first.sealedBy, "agent", "封它的是 deed review --skip");
  assert.notEqual(first.closedAt, null, "账本上真写过一次封存");
  assert.equal(needsReview(tight, session, { ...first, closedAt: undefined }), true, "没有 closedAt 就不是封存");
  assert.deepEqual(signBlockers(doc, session, tight), [PERIOD_OWED], "封过的段不再重算，但这一期仍缺期审");
});

// 守卫的另一半：被 pass 封的段没有 exemptions——它照常按今天的审查设置重算。
// 少了这一条，把守卫写成「只要 closedAt 不是 null 就豁免」也能全绿，而那会把
// 审过的段一并免责，与「pass 封的段照样重算」正好相反。
test("a segment a reviewer passed is still weighed, so the exemption is only for a seal", () => {
  const heavy = (n, id, path) => ({ v: 1, at: T(n), k: "task.done", s: null, id, evidence: "ran", by: "agent",
    digest: "a".repeat(64), digestPath: path, changed: [path], bytes: { [path]: 92160 } });
  const session = fold([turn(1), goal(2), add(3, "T1", ["docs/a.md"]), heavy(4, "T1", "docs/a.md"), sealed(5, "S01.1")]).sessions[0];
  const first = session.segments[0];
  assert.equal(first.sealedBy, null, "关闭这一段的是结论，不是 deed review --skip");
  // 装置：把 docs/** 从免审名单里拿掉——此时这一份会送去审，而它已经有人看过。
  const tight = { ...config, review: { ...config.review, exempt: [] } };
  assert.equal(needsReview(tight, session, first), true, "今天的审查设置会把它送去审");
  assert.equal(reviewState(tight, session, first), "pass", "可它已经有人看过：结局不因此改变");
  assert.equal(first.sealedBy, null, "半封存不在这条上");
});

// 半个封存的真实来路：签收核对把一条写在 deed review --skip 封过的段里的任务点回来，段被重新打开——
// 留着 sealedBy（写过封存的人），closedAt 清成 null。这不是手改账本才出现的形状，
// 而是 fail 分支每天都会造出来的；对它按审查设置重算是本意，所以这条用例要跟着它走。
test("an old period verdict that named a segment reopens it, and that half-seal is weighed again", () => {
  const seal = (n, segment) => ({ v: 5, at: T(n), k: "segment.seal", s: null, segment, why: "只动了文档", by: "agent" });
  const whole = (n) => ({ v: 9, at: T(n), k: "review.log", s: null, scope: "session", by: "qa", verdict: "fail",
    brief: "b.md", briefDigest: "a".repeat(64), why: "S01.1 的结论没对上这一期", rework: ["S01.1"] });
  const session = fold([
    turn(1), goal(2),
    add(3, "T1", ["core/a.mjs"]), done(4, "T1", "core/a.mjs"), seal(5, "S01.1"),
    add(6, "T2", ["docs/b.md"]), done(7, "T2", "docs/b.md"),
    whole(8),
  ]).sessions[0];
  const first = session.segments[0];
  assert.equal(first.sealedBy, "agent", "写过封存的人还留在这一格上");
  assert.equal(first.closedAt, null, "可这一段已经被签收核对打回、重新打开");
  assert.equal(needsReview(config, session, first), true, "半个封存不算封过：按今天的审查设置重算");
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
  assert.deepEqual(signBlockers(reopened, reopened.sessions[0], config), [PERIOD_OWED], "段重新判过，这一期还差期审");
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

// 一段走过一轮之后，"要不要再审"按这一份清单真要判的条目算：判过、之后没动过的沿用，
// 不再把这一段的审查设置算作凭据。否则只要段里躺过一条碰过 core/** 的旧交付，
// 这段永远都要审——"判过的不再判"就白写了。
test("whether a segment needs another review is asked of the items still open, not all of them", () => {
  const doc = fold([
    turn(1), goal(2),
    add(3, "T1", ["core/fold.mjs"]), add(4, "T2", ["docs/b.md"]), done(5, "T1"),
    { v: 1, at: T(6), k: "task.done", s: null, id: "T2", evidence: "ran", by: "agent", digest: "b".repeat(64), digestPath: "docs/b.md", changed: ["docs/b.md"], bytes: { "docs/b.md": 100 } },
    { v: 35, at: T(7), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "pass", brief: "b.md", findings: [], results: [{ id: "T1", verdict: "met" }, { id: "T2", verdict: "met" }] },
    { v: 1, at: T(8), k: "task.add", s: null, id: "T3", title: "T3", criteria: "c", files: ["docs/c.md"] },
    { v: 1, at: T(9), k: "task.done", s: null, id: "T3", evidence: "ran", by: "agent", digest: "c".repeat(64), digestPath: "docs/c.md", changed: ["docs/c.md"], bytes: { "docs/c.md": 90 } },
  ]);
  const session = doc.sessions[0];
  // T1（碰过 core/**）已经判过、之后没动过：它不参与下一份清单，也就不再把这段拖进审查。
  assert.equal(needsReview(config, session, session.segments[0]), false, "新的一条只碰 docs/** 的小改动，这段不必再出清单");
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

// 一段审查通过、之后又进了新活：那份结论判的不是现在的内容，"等你判决"就不成立。
// 以前 reviewDue 只看 segment.verdict，回空——该谁审这一步谁都不动，作者在那边干等。
test("a pass the segment has outgrown asks for a new sheet instead of a verdict", () => {
  const ledger = [
    turn(1), goal(2), add(3, "T1", ["core/fold.mjs"]), done(4, "T1"),
    { v: 35, at: T(5), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "pass", brief: "b.md", findings: [], results: [{ id: "T1", verdict: "met" }] },
    { v: 1, at: T(6), k: "task.add", s: null, id: "T2", title: "T2", criteria: "c", files: ["core/rules.mjs"] },
    done(7, "T2"),
  ];
  const doc = fold(ledger);
  const session = doc.sessions[0];
  const due = reviewDue(doc, config);
  assert.equal(due.needs, "brief", "该重新出一份清单");
  assert.equal(due.segment, "S01.1");
  assert.equal(verdictStands(session, session.segments[0]), false, "过期的 pass 不算数");
  assert.deepEqual(signBlockers(doc, session, config), ["S01.1 还没有审查通过（审查者判的是这一段通不通过）"], "不再说等判决");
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

// 沿用只在有在案结论时成立：期审把这一段点名重开（它的 pass 被顶掉），
// 这一段每一条都要重新过一遍，不能拿一份不存在的结论放行。
test("carried judgements do not outlive the conclusion they hang on", () => {
  const ledger = [
    turn(1), goal(2), add(3, "T1", ["core/fold.mjs"]), done(4, "T1"),
    { v: 36, at: T(5), k: "review.brief", s: null, segment: "S01.1", by: "agent", brief: "s1.md", guide: "s1-reviewer.md", tasks: ["T1"] },
    { v: 35, at: T(6), k: "review.log", s: null, segment: "S01.1", by: "qa", verdict: "pass", brief: "s1.md", findings: [], results: [{ id: "T1", verdict: "met" }] },
    { v: 20, at: T(7), k: "review.brief", s: null, scope: "session", by: "qa", brief: "p1.md", briefDigest: "e".repeat(64) },
    { v: 35, at: T(8), k: "review.log", s: null, scope: "session", by: "qa", verdict: "fail", brief: "p1.md", findings: [], rework: ["S01.1"], why: "这一段说得不对" },
  ];
  const doc = fold(ledger);
  const session = doc.sessions[0];
  const seg = session.segments[0];
  assert.equal(reviewOf(session, seg), null, "期审把那一段的结论顶掉了");
  assert.equal(needsReview(config, session, seg), true, "没有在案结论，这一段得重新过一遍");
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
  assert.equal(awaitingJudgement(session, seg), false, "不再等你判决");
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
// 这一条用例盯的是三处口径一致：reviewable 说 false，reviewDue 说没有，封存不被挡。
test("a segment with nothing delivered is not something to review", () => {
  const drop = (n, id) => ({ v: 1, at: T(n), k: "task.drop", s: null, id, why: "改主意不做了", by: "agent" });
  const all = fold([turn(1), add(2, "T1", ["src/a.mjs"]), add(3, "T2", ["src/b.mjs"]), add(4, "T3", ["src/c.mjs"]),
    drop(5, "T1"), drop(6, "T2"), drop(7, "T3")]);
  const segment = all.sessions[0].segments[0];
  assert.equal(reviewable(all.sessions[0], segment), false, "一条交付都没有：没有可判的东西");
  assert.equal(reviewDue(all, config), null, "没人该被叫起来审这一段");
  assert.deepEqual(sealBlockers(config, all.sessions[0], segment), [], "封存不被挡：它的结局是封存，不是一份没人答的卷子");
  assert.match(nextAction(all, config).command, /--skip|deed submit|deed point|deed check/, "下一步不该是起审查");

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
