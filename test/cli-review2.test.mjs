import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { workspace } from "./support/lib.mjs";
import { readEvents } from "../lib/store.mjs";
import { fold } from "../core/fold.mjs";
import { EVENT_VERSION, validateEvent } from "../core/events/index.mjs";
import { panelRecord, buildNow, watchedFiles } from "../lib/panel.mjs";
import { applyGate } from "../board/gates.mjs";
import { gatesOf } from "../core/policy/gates.mjs";
import {
  CLI, OFF, deed, later, gate, judgeAll, signHere, kinds, briefs, proof,
  freshPlan,

  addTask, deliverTask, undoDelivery, dropTask, writeLines, planFile, writePlan, readPlan,
  setGoal, startReview, answer, answerPath, moreSegments } from "./support/cli.mjs";

// 名字由通道决定：命令写的行是 agent 做的，命令行上没有名字可填；写下的名字不靠谁自报。
test("a verdict is written by the channel, and no name goes on the command line", () => {
  const cwd = workspace("name-not-a-flag");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "改重放", "总账能重放");
  deliverTask(cwd, "T1", "跑了 16 条", { file: "core/fold.mjs" });
  assert.equal(startReview(cwd, "S01.1").status, 0, "先把清单交出去");
  const named = deed(cwd, "review", "--segment", "S01.1", "--by", "qa");
  assert.equal(named.status, 1, "命令面不再收名字");
  assert.match(named.stderr, /不认 --by/);
  assert.equal(kinds(cwd).filter((one) => one === "review.log").length, 0, "被拒的结论不进账本");
  assert.equal(answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] }).status, 0);
  const row = readEvents(cwd).filter((one) => one.k === "review.log").pop();
  assert.equal(row.by, "agent", "命令写下的那条结论按通道记成 agent 做的");
});

// 3) a fail verdict asks for a rework, not for a pass
test("a failed review hands the named work back, and nobody is asked to sign off on it", () => {
  const cwd = workspace("fail-next");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "先交一条", "交了就成");
  const pinned = proof(cwd);
  deliverTask(cwd, "T1", "交了", { file: "proof.txt" });
  const brief = startReview(cwd, "S01.1");
  assert.equal(brief.status, 0);
  const log = answer(cwd, "S01.1", {
    verdict: "不通过",
    rows: [{ id: "T1", verdict: "unmet", note: "交付记录只说了半句" }],
    extra: ["依据只说了半句"],
    why: "交付记录只说了半句",
  });
  assert.equal(log.status, 0, log.stderr);
  const state = deed(cwd, "state");
  assert.match(state.stdout, /deed submit/, "被点名的那条回到未做，下一步是在清单里再勾一次");
  assert.doesNotMatch(state.stdout, /deed judge --pass/, "结论是不合格，下一步不可能是放行");
});

// 4) a task added after the brief is handed out opens the next segment; the brief stays answerable
test("new work lands in the next segment, and a brief only ages when its own segment moves", () => {
  const cwd = workspace("brief-task-drift");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "第一条", "做到");
  const pinned = proof(cwd);
  deliverTask(cwd, "T1", "做了", { file: "proof.txt" });
  const first = startReview(cwd, "S01.1");
  assert.equal(first.status, 0);

  // 清单发出去了还在等结论：这一段由活关着，新条目自己落到下一段——
  // 旧清单没被这一条顶掉，这一段从发出去到现在确实没变过。
  // 这一段已经送审：新活写在空标题的 ## 段里，submit 时领下一段的号。
  freshPlan(cwd);
  const briefLines = readPlan(cwd).replace(/\s*$/u, "").split("\n");
  const briefAt = briefLines.findIndex((one) => /^## （/u.test(one));
  writePlan(cwd, [...briefLines.slice(0, briefAt), "", "## ", "", "- ? 又想起一条", "  标准：看：也得做到（命令退出 0）"].join("\n") + "\n");
  assert.equal(deed(cwd, "submit").status, 0);
  const session = fold(readEvents(cwd)).sessions[0];
  assert.equal(session.tasks.find((one) => one.id === "T2").segment, "S01.2", "送审之后的新活开下一段");
  assert.notEqual(session.segments[0].closedAt, null, "活都有着落：这一段已经由活关着（审查不冻它）");

  const pass = answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] });
  assert.equal(pass.status, 0, pass.stderr);
  assert.match(pass.stdout, /结论已落/);

  // 前一段由活关着，排在后面的那一段收交付。
  deliverTask(cwd, "T2", "也做了", { file: "proof.txt" });
  assert.equal(startReview(cwd, "S01.2").status, 0);
  // 清单发出去之后这一段冻结：再交一遍会被拒——要改，先撤回这份清单。
  // 这一段每条都已交付：勾上已交的条目在 submit 里不产生新的交付，
  // 拒的是"没有要落的改动"，不是"在审"；冻结对交付的拦截在这里量不到。
  const frozen = deliverTask(cwd, "T2", "又做了一遍", { file: "proof.txt" });
  assert.equal(frozen.status, 1, "在审的段落不能交付");
  assert.match(frozen.stderr, /在审/, "拒的时候说清是冻结");
  assert.equal(deed(cwd, "review", "--segment", "S01.2", "--withdraw", "--why", "要按新的一版重交").status, 0, "撤回要指明是哪一段手上那份清单");
  // 已经交过的那条要再交一版：先取消勾选写理由，再勾上写新的交付。
  assert.equal(undoDelivery(cwd, "T2", "上一版作废，按新的一版重交").status, 0);
  assert.equal(deliverTask(cwd, "T2", "又做了一遍", { file: "proof.txt" }).status, 0, "撤回之后这一段回到执行态");
  assert.equal(startReview(cwd, "S01.2").status, 0, "撤回之后要重出一份清单");
  const older = answer(cwd, "S01.2", { verdict: "不通过", rows: [{ id: "T2", verdict: "unmet", note: "再看法" }], why: "再看法" });
  assert.equal(older.status, 0, older.stdout + older.stderr);
});

// 结论按条落下：pass 要这一段每条都判过；判过又没变的条目，下一份清单不再要人重判。
test("a verdict is per item, and the next brief stops asking for ones already judged", () => {
  const cwd = workspace("per-item");
  deed(cwd, "init", "--said", "开始");
  // 两条都写进清单再交付：一条交完这一段就自己关了，事后再加会落到下一段。
  addTask(cwd, "甲", "能跑");
  addTask(cwd, "乙", "能跑");
  deliverTask(cwd, "T1", "node --test 1/1", { file: "a.mjs" });
  deliverTask(cwd, "T2", "node --test 2/2", { file: "b.mjs" });
  assert.equal(startReview(cwd, "S01.1").status, 0);

  const file = answerPath(cwd, "S01.1");
  const template = fs.readFileSync(file, "utf8");
  // 一条都没判：把预填的那些「达成」删掉，结论文件就成了一张空卷子。
  fs.writeFileSync(file, template.split("\n").filter((line) => !/^- T\d+ /u.test(line)).join("\n"));
  const bare = answer(cwd, "S01.1", { verdict: "通过" });
  assert.equal(bare.status, 1, "一条都没判就 pass，等于替审查者签字");
  assert.match(bare.stderr, /pass 要每条都判过/, "缺了哪几条要说出来");
  assert.match(bare.stderr, /T1、T2/);

  // 只判一条：T2 那一行没写，pass 仍然不成立。
  fs.writeFileSync(file, template.split("\n").filter((line) => !/^- T2 /u.test(line)).join("\n"));
  const half = answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] });
  assert.equal(half.status, 1, "只判一条也不行");
  assert.match(half.stderr, /T2 还没有判定/);

  // 一条达成、一条没达成：结论按条落下，要退回的那条由「没达成」推出来。
  fs.writeFileSync(file, template);
  const failed = answer(cwd, "S01.1", {
    verdict: "不通过",
    rows: [{ id: "T1", verdict: "met" }, { id: "T2", verdict: "unmet", note: "跑不起来" }],
    why: "第二条不行",
  });
  assert.equal(failed.status, 0, failed.stdout + failed.stderr);
  const ledger = readEvents(cwd).find((one) => one.k === "review.log");
  assert.deepEqual(ledger.results.map((one) => one.id + "=" + one.verdict), ["T1=met", "T2=unmet"], "账本上按条落下");
  assert.equal(ledger.results[0].files, undefined, "每条判定只留结论，不再带字节");
  assert.deepEqual(fold(readEvents(cwd)).sessions[0].reviews[0].rework, ["T2"], "要退回的那条由「没达成」推出来");

  // 补完被点名的那条，再出清单：判过又没变的 T1 不再要人重判。
  deliverTask(cwd, "T2", "node --test 3/3", { file: "b.mjs" });
  assert.equal(startReview(cwd, "S01.1").status, 0);
  const handed = fold(readEvents(cwd)).sessions[0].briefs.at(-1);
  assert.deepEqual(handed.tasks, ["T2"], "这一份只判重交的那条");
  const text = fs.readFileSync(path.join(cwd, handed.brief), "utf8");
  assert.match(text, /- T1 · 甲 · 上次 met[^\n]*判定沿用/u, "判过又没动过的那条只留一行");
  assert.doesNotMatch(text, /### T1 · 甲/u, "它不再展开");
  assert.match(text, /## 要重判的/u);
  // 结论文件也只列要重判的那条：T1 的 met 不必再判一遍。
  const answerText = fs.readFileSync(path.join(cwd, handed.answer), "utf8");
  assert.match(answerText, /^- T2 乙 达成$/mu);
  assert.doesNotMatch(answerText, /^- T1 /mu);
  // 只判重交的那条，整段照样通过：判过又没变的沿用上一份。
  // rows 留空：这一份的结论文件本来就只列着 T2，提交的就是账本上等结论的那一份。
  const reuse = answer(cwd, "S01.1", { verdict: "通过" });
  assert.equal(reuse.status, 0, reuse.stdout + reuse.stderr);
  const live = fold(readEvents(cwd)).sessions[0].reviews.at(-1);
  assert.deepEqual(live.results.map((one) => one.id), ["T2"], "这一份只落下 T2 的判定");
  assert.equal(live.verdict, "pass");
});

// 清单没被回答之前这一段冻结；撤回是唯一的出路，账本上留着谁、为什么。
test("a frozen segment refuses work until the brief is withdrawn, and the withdrawal is recorded", () => {
  const cwd = workspace("frozen");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "甲", "能跑");
  deliverTask(cwd, "T1", "node --test 1/1", { file: "a.mjs" });
  assert.equal(startReview(cwd, "S01.1").status, 0);

  // 交付那条也走 deliverTask：这一段每条都已交付，submit 对已交条目不产生交付事件，
  // 拒的是"没有要落的改动"，不是"在审"；冻结对交付的拦截在这里量不到。
  for (const [what, attempt] of [
    ["交付", () => deliverTask(cwd, "T1", "又跑了一遍", { file: "a.mjs" })],
    ["撤回交付", () => undoDelivery(cwd, "T1", "说错了话")],
  ]) {
    const refused = attempt();
    assert.equal(refused.status, 1, what + "在冻结的段里不该被收下");
    assert.match(refused.stderr, /在审/, what + "要说出冻结这件事");
  }
  // 冻结挡的是文件改动：记录层面的交互照旧——记轮次、放弃一条。
  assert.equal(deed(cwd, "say", "再看看").status, 0, "记轮次不受冻结影响");
  // 新活不进冻结的段：清单里另开空标题的一节，submit 时领下一段的号。
  freshPlan(cwd);
  const frozenLines = readPlan(cwd).replace(/\s*$/u, "").split("\n");
  const frozenAt = frozenLines.findIndex((one) => /^## （/u.test(one));
  writePlan(cwd, [...frozenLines.slice(0, frozenAt), "", "## ", "", "- ? 又想起一条", "  标准：看：跑得通（命令退出 0）"].join("\n") + "\n");
  assert.equal(deed(cwd, "submit").status, 0, "新活不进冻结的段");
  assert.equal(dropTask(cwd, "T2", "不做了").status, 0, "放弃是记录，不是换字节");
  assert.equal(fold(readEvents(cwd)).sessions[0].tasks.find((one) => one.id === "T2").segment, "S01.2");

  const left = deed(cwd, "review", "--segment", "S01.1", "--withdraw");
  assert.equal(left.status, 1, "撤回要写清为什么");
  assert.match(left.stderr, /--why/);
  const done_ = deed(cwd, "review", "--segment", "S01.1", "--withdraw", "--why", "要按新的一版重交");
  assert.equal(done_.status, 0, done_.stdout + done_.stderr);
  assert.match(done_.stdout, /撤回清单 · S01\.1/);
  const told = readEvents(cwd).find((one) => one.k === "review.withdraw");
  assert.equal(told.why, "要按新的一版重交", "撤回的理由留在账本上");
  assert.equal(told.by, "agent");
  // 已交过的那条要再交一版：先取消勾选写理由，再勾上写新的交付。
  assert.equal(undoDelivery(cwd, "T1", "上一版作废，按新的一版重交").status, 0);
  assert.equal(deliverTask(cwd, "T1", "又跑了一遍", { file: "a.mjs" }).status, 0, "撤回之后这一段回到执行态");
});

test("a brief handed out before the ledger moved is replaced, not answered", () => {
  const cwd = workspace("brief-moved");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "先说一句要做的事", "做完了");
  const pinned = proof(cwd);
  deliverTask(cwd, "T1", "第一次交付", { file: "proof.txt" });

  const first = startReview(cwd, "S01.1");
  assert.equal(first.status, 0, first.stderr);
  const seen = new Set(briefs(cwd));
  const again = startReview(cwd, "S01.1");
  assert.match(again.stdout, /已经出过清单，正在判/, "账本没动时，同一份清单就继续等结论");

  // 清单在等结论时这一段是冻结的：撤回一条交付会被拒——要改就先撤回清单。
  const blocked = undoDelivery(cwd, "T1", "那条交付说错了话");
  assert.equal(blocked.status, 1, "在审的段落不能改");
  assert.match(blocked.stderr, /在审/);
  assert.equal(deed(cwd, "review", "--segment", "S01.1", "--withdraw", "--why", "要按新的一版重交").status, 0);
  undoDelivery(cwd, "T1", "那条交付说错了话");
  deliverTask(cwd, "T1", "第二次交付", { file: "proof.txt" });
  const third = startReview(cwd, "S01.1");
  assert.match(third.stdout, /第 2 份/, "撤回之后重出，是这一段的第二份");
  const fresh = briefs(cwd).filter((one) => !seen.has(one));
  assert.equal(fresh.length, 3, "只该多出一组：清单、角色包与结论文件");
  const sheet = fresh.find((one) => !one.endsWith("-reviewer.md") && !one.endsWith("-answer.md"));
  const text = fs.readFileSync(path.join(cwd, ".deed", "review", sheet), "utf8");
  assert.match(text, /第二次交付/);
  assert.match(text, /撤回的交付：那条交付说错了话/);
});

test("a review may carry more than one finding, and all of them land", () => {
  const cwd = workspace("many-findings");
  const pin = proof(cwd);
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "改文件", "改完");
  deliverTask(cwd, "T1", "改完", { file: "core/a.mjs" });
  startReview(cwd, "S01.1");
  const one = answer(cwd, "S01.1", {
    verdict: "不通过",
    rows: [{ id: "T1", verdict: "unmet", note: "两条都得改" }],
    extra: ["第一条", "第二条"],
    why: "两条都得改",
  });
  assert.equal(one.status, 0, one.stdout + one.stderr);
  const log = readEvents(cwd).filter((event) => event.k === "review.log").pop();
  assert.deepEqual(log.findings, ["第一条", "第二条"], "写好的一条都不能丢");
});

test("a pass names the segment it settled, and the next step is the signature", () => {
  const cwd = workspace("skip-seal");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "交一条", "交了");
  deliverTask(cwd, "T1", "交了", { file: "proof.txt" });
  startReview(cwd, "S01.1");
  const pass = answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] });
  assert.match(pass.stdout, /S01\.1 .*结论已落/);
  const state = deed(cwd, "state");
  assert.equal(state.status, 0);
  assert.match(state.stdout, /签收/, "结论落下之后下一步就是签收：没有谁在等判决");
  assert.doesNotMatch(state.stdout, /判决/);
  // 判的还是现在这份内容：同一批字节上不能再落一份——不出新清单，也没有可回答的清单。
  const again = startReview(cwd, "S01.1");
  assert.equal(again.status, 1, "判的还是现在这份内容：不能再落一份");
  assert.match(again.stderr, /没有可判的段|再出一份只会在同一批字节上判第二遍/);
  const resubmit = deed(cwd, "review", "--segment", "S01.1", "--submit");
  assert.equal(resubmit.status, 1, "没有在等的清单：同一份不能落第二遍");
  assert.match(resubmit.stderr, /没有等结论的清单/);
});

// 跳过是一种结论，不是一种判断：它不改任何任务状态、不算在案 pass，理由要写下来。
test("a skipped review leaves every task where it was, and must say why", () => {
  const cwd = workspace("skip-verdict");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "改文档", "读得懂");
  deliverTask(cwd, "T1", "写完了", { file: "docs/a.md" });
  startReview(cwd, "S01.1");
  const silent = answer(cwd, "S01.1", { verdict: "跳过" });
  assert.equal(silent.status, 1, "跳过也要写一句为什么");
  assert.match(silent.stderr, /「为什么」里要写一句/u);
  const skipped = answer(cwd, "S01.1", { verdict: "跳过", why: "只改了文档，没什么可判的" });
  assert.equal(skipped.status, 0, skipped.stderr);
  assert.match(skipped.stdout, /审查跳过 · S01\.1/u);
  const one = fold(readEvents(cwd)).sessions[0];
  assert.equal(one.reviews.at(-1).verdict, "skip");
  assert.deepEqual(one.reviews.at(-1).results, [], "跳过不要求逐条判定");
  assert.equal(one.tasks.find((task) => task.id === "T1").status, "done", "跳过不改任何任务状态");
  assert.equal(one.segments[0].reviewVerdict, "skip", "段头上记着它，但它不是 pass");
  assert.doesNotMatch(deed(cwd, "state").stdout, /审查通过/);
  assert.match(deed(cwd, "state").stdout, /签收/, "跳过之后下一步还是签收：不算在案 pass，也不催新清单");
});

// 规模规则得在真工作区里说得通：一次只碰两份小文档的交付免审，一份大文档就要审。

// 交付记的是「动过哪些路径」，不称字节：审查不判字节（文件一直在变，判它只会把做对的事判死）。
test("a delivery records the paths it moved", () => {
  const cwd = workspace("weigh");
  deed(cwd, "init", "--said", "开始");
  fs.mkdirSync(path.join(cwd, "docs"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "docs", "a.md"), "a");
  fs.writeFileSync(path.join(cwd, "proof.txt"), "proof");
  assert.equal(addTask(cwd, "写两份小文档", "两份都在").status, 0);
  // 文件已经在盘上：这次交付量的是它，不替它写内容。
  deliverTask(cwd, "T1", "写下 docs/a.md", { file: "docs/a.md", keep: true });
  const handed = readEvents(cwd).find((one) => one.k === "task.done");
  assert.ok(handed.changed.includes("docs/a.md"), "记下它动过的那一份");
  assert.equal(handed.bytes, undefined, "不再称字节");
  assert.equal(handed.sha, undefined, "也不再算内容指纹");
});

// 段由活自己关、审查是可选的：两段都没人审过，签收照样成立，也没有哪一段被记成「审查过」。
test("a period whose segments were never reviewed signs without anything else", () => {
  const cwd = workspace("all-exempt-sign");
  deed(cwd, "init", "--said", "开始");
  deed(cwd, "say", "改两份文档");
  fs.mkdirSync(path.join(cwd, "docs"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "docs", "a.md"), "a", "utf8");
  addTask(cwd, "改 a", "docs/a.md 有一句话");
  deliverTask(cwd, "T1", "改好 docs/a.md", { file: "docs/a.md" });
  // S01.1 由活关了：新活写在空标题的 ## 段里，submit 时领 S01.2。
  fs.writeFileSync(path.join(cwd, "docs", "b.md"), "b", "utf8");
  freshPlan(cwd);
  const exemptLines = readPlan(cwd).replace(/\s*$/u, "").split("\n");
  const exemptAt = exemptLines.findIndex((one) => /^## （/u.test(one));
  writePlan(cwd, [...exemptLines.slice(0, exemptAt), "", "## ", "", "- ? 改 b", "  标准：看：docs/b.md 有一句话（命令退出 0）"].join("\n") + "\n");
  assert.equal(deed(cwd, "submit").status, 0);
  deliverTask(cwd, "T2", "改好 docs/b.md", { file: "docs/b.md" });
  // 两段都有了下落：签收问的只有这两条，没有人需要先判这一期。
  const signed = signHere(cwd, "可以");
  assert.equal(signed.status, 0, signed.stderr);
  assert.match(signed.stdout, /没经过审查 · S01\.1/, "签收屏最前面要说清哪几段没有结论（审查可跳过，但不该没人知道）");
});

// 默认审查设置是空的：deed 不知道别的项目把代码放在哪，也不替它挑哪些路径要审、哪些不用。
// 审查没有门（§17.3）之后，这份声明只剩「这个工作区说过什么」，不再是放行的条件。
test("a fresh workspace declares no review paths of its own", () => {
  // 审查路径这一格已经撤掉（§17.4）：新工作区的配置里不再有它，
  // 也就没有「默认必审 / 默认免审」这种 preset——审查是可选的，由每一段自己看。
  const cwd = workspace("default-gate");
  deed(cwd, "init", "--said", "开始");
  const config = JSON.parse(fs.readFileSync(path.join(cwd, ".deed", "config.json"), "utf8"));
  assert.equal(config.review, undefined, "配置里不再有审查路径这一格");
  assert.deepEqual(Object.keys(config).sort(), ["board", "gates"], "剩下的只有门与端口");
});

test("the second and third brief of one segment say how many there have been", () => {
  const cwd = workspace("brief-nth");
  deed(cwd, "init", "--said", "开始");
  proof(cwd, "a.mjs");
  addTask(cwd, "甲", "能跑");
  deliverTask(cwd, "T1", "node --test 1/1", { file: "a.mjs" });
  assert.match(startReview(cwd, "S01.1").stdout, /S01\.1 的第 1 份/);
  // 这一段在等结论时冻结：要改这一段的活，先撤回手上那份清单，再重出一份。
  assert.equal(deed(cwd, "review", "--segment", "S01.1", "--withdraw", "--why", "要交新的一版").status, 0);
  undoDelivery(cwd, "T1", "上一版作废，要交新的一版");
  deliverTask(cwd, "T1", "node --test 2/2", { file: "a.mjs" });
  const second = startReview(cwd, "S01.1");
  assert.match(second.stdout, /S01\.1 的第 2 份/);
  assert.doesNotMatch(second.stdout, /先看上一份/, "第二份还用不着提醒");
  // 每段花了多少不进门也不上屏：它一次也没改变过做法，就删了。
  assert.doesNotMatch(deed(cwd, "state").stdout, /花了 ·/);
  assert.equal(deed(cwd, "review", "--segment", "S01.1", "--withdraw", "--why", "还有一版").status, 0);
  undoDelivery(cwd, "T1", "上一版作废，还有一版");
  deliverTask(cwd, "T1", "node --test 3/3", { file: "a.mjs" });
  const third = startReview(cwd, "S01.1");
  assert.match(third.stdout, /S01\.1 的第 3 份/);
  assert.match(third.stdout, /先看上一份的审查者点了哪几条/);
});

// 一份清单交出去就等结论：不回答就再出一份只是重写一张没人读过的卷子；
// 期审整层撤掉了（D58）：签收只问「各段关了没有、每条有没有下落」。
test("a handed-out brief waits for its verdict, and the signature does not wait for a period review", () => {
  const cwd = workspace("review-order");
  deed(cwd, "init", "--said", "开始");
  fs.mkdirSync(path.join(cwd, "core"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "core", "a.mjs"), "x\n");
  addTask(cwd, "写一处实现", "文件在");
  deliverTask(cwd, "T1", "写了 core/a.mjs", { file: "core/a.mjs" });

  const first = startReview(cwd, "S01.1");
  assert.equal(first.status, 0, first.stderr);
  assert.doesNotMatch(first.stdout, /--by/, "印出来的命令不带名字");
  const again = startReview(cwd, "S01.1");
  assert.match(again.stdout, /已经出过清单，正在判/, "同一份清单继续等结论，不重出");
  assert.equal(answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] }).status, 0);

  // 各段关完之后没有人要先审这一期，签收直接成立。
  moreSegments(cwd, 3);
  const unknown = deed(cwd, "review", "--all");
  assert.equal(unknown.status, 1, "没有整期这一档：--all 只是个认不出的开关");
  assert.match(unknown.stderr, /不认 --all/u);
  const signed = signHere(cwd, "可以");
  assert.equal(signed.status, 0, signed.stdout + signed.stderr, "段都关了、每条都有着落：签得下来");
});

test("a delivery with no command behind it says so in the brief", () => {
  const cwd = workspace("run-saying");
  deed(cwd, "init", "--said", "开始");
  fs.writeFileSync(path.join(cwd, "note.md"), "one\n");
  addTask(cwd, "改一句话", "改好了");
  deed(cwd, "plan");
  const file = path.join(cwd, ".deed", "plan.md");
  fs.writeFileSync(
    file,
    fs.readFileSync(file, "utf8").replace(/- \[ \] T1 (.*)\n/, "- [x] T1 $1\n  交付：改了一句，看起来没问题\n"),
    "utf8",
  );
  const ok = deed(cwd, "submit");
  assert.equal(ok.status, 0, ok.stderr);
  startReview(cwd, "S01.1");
  const brief = fs
    .readdirSync(path.join(cwd, ".deed", "review"))
    .filter((one) => /\.md$/u.test(one) && !/-reviewer\.md$/u.test(one) && !/-answer\.md$/u.test(one))
    .map((one) => fs.readFileSync(path.join(cwd, ".deed", "review", one), "utf8"))
    .at(-1);
  // 没有命令核过的交付在清单上只算说法：审查者看得到它和「跑过」「核过」的区别
  assert.match(brief, /† 的交付没有配可核的命令/, "只是说法在抬头说一次，不再逐条重复");
  assert.match(brief, /交付†：/);
});

// 人的动作不从命令面「自述」进来：判决这个动词已经退场，签收也不在命令行；这几条路一行都不记。
// 签收的人在对话里答过才走 `--said`，那条路在 cli-rules2 单独验。
test("a human gate on the command line writes nothing", () => {
  const cwd = workspace("gates-closed");
  deed(cwd, "init", "--said", "开始");
  const before = readEvents(cwd).length;
  const sign = deed(cwd, "sign", "--words", "可以");
  assert.equal(sign.status, 1);
  assert.match(sign.stderr, /面板/);
  const judge = deed(cwd, "judge", "S01.1");
  assert.equal(judge.status, 1, "判决退场了：没有这个动作");
  assert.match(judge.stderr, /没有这个动作/u, "退场的动词要说清它不在了");
  const overturn = deed(cwd, "judge", "--overturn", "R1", "--why", "不服");
  assert.equal(overturn.status, 1, "推翻那个动作也不在命令行上");
  assert.match(overturn.stderr, /没有这个动作/u);
  const topic = deed(cwd, "topic", "release", "I1");
  assert.equal(topic.status, 1, "议题那一条连动词都还没有");
  assert.equal(readEvents(cwd).length, before, "这几条路都不记账");
});

// 已经判过、之后没动过的条目：重审清单里只留一行（编号 · 标题 · 上次判定），
// 不再展开标准与交付——重判一遍等于把别人的工作重做。
test("a second brief only expands what has to be judged again", () => {
  const cwd = workspace("brief-second");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "第一条", "跑得通");
  addTask(cwd, "第二条", "跑得通");
  assert.equal(deliverTask(cwd, "T1", "跑：跑得通").status, 0);
  assert.equal(deliverTask(cwd, "T2", "跑：跑得通").status, 0);
  assert.equal(startReview(cwd, "S01.1").status, 0);
  const file = answerPath(cwd, "S01.1");
  const template = fs.readFileSync(file, "utf8");
  // 不合格也要逐条判定，不然重审没有可沿用的东西：T1 那一行没写，只剩 T2 没达成。
  fs.writeFileSync(file, template.split("\n").filter((line) => !/^- T1 /u.test(line)).join("\n"));
  const bare = answer(cwd, "S01.1", { verdict: "不通过", rows: [{ id: "T2", verdict: "unmet", note: "没做到" }], why: "第二条没做到" });
  assert.equal(bare.status, 1, "不合格也要逐条判定，不然重审没有可沿用的东西");
  assert.match(bare.stderr, /要每条都判过/u);
  assert.match(bare.stderr, /T1/u, "缺了哪条要说出来");
  // 结论是不通过、每条的判定却都是达成：没有一条要退回的活，这不算一次不合格。
  fs.writeFileSync(file, template);
  const wrong = answer(cwd, "S01.1", { verdict: "不通过", rows: [{ id: "T1", verdict: "met" }, { id: "T2", verdict: "met" }], why: "x" });
  assert.equal(wrong.status, 1, "一条没达成的「不通过」没有可退回的活");
  assert.match(wrong.stderr, /没有一条「没达成」/u);
  const ok = answer(cwd, "S01.1", { verdict: "不通过", rows: [{ id: "T1", verdict: "met" }, { id: "T2", verdict: "unmet", note: "没做到" }], why: "第二条没做到" });
  assert.equal(ok.status, 0, ok.stderr);
  // 被点名的那条重新交付之后，再出一份清单：它要重判，T1 的判定沿用。
  assert.equal(deliverTask(cwd, "T2", "又跑一遍").status, 0);
  // 按命令印出来的那份读：文件名带 "-2" 的那种，字母序排在第一份前面，不能靠 at(-1) 猜。
  const made = startReview(cwd, "S01.1");
  assert.equal(made.status, 0, made.stderr);
  const brief = fs.readFileSync(path.join(cwd, made.stdout.match(/\.deed[\\/]review[\\/]\S+\.md/u)[0]), "utf8");
  assert.match(brief, /要重判的/u);
  assert.match(brief, /### T2 · 第二条/u, "被退回的那条要展开");
  assert.doesNotMatch(brief, /### T1 · 第一条/u, "没动过的那条不再展开");
  assert.match(brief, /- T1 · 第一条 · 上次 met[^\n]*判定沿用/u);
});

// 审查者的临时区开在仓库外：仓库里的目录一旦被当成临时区，把整个工作区复制进去
// 就成了自己套自己；角色包里也明说不能提交。
test("the reviewer's scratch sits outside the workspace and the pack says no commits", () => {
  const cwd = workspace("scratch-outside");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "改重放", "总账能重放");
  deliverTask(cwd, "T1", "跑了 16 条", { file: "core/fold.mjs" });
  assert.equal(startReview(cwd, "S01.1").status, 0);
  const guide = fs
    .readdirSync(path.join(cwd, ".deed", "review"))
    .filter((one) => one.endsWith("-reviewer.md"))
    .map((one) => fs.readFileSync(path.join(cwd, ".deed", "review", one), "utf8"))
    .pop();
  const line = guide.split("\n").find((one) => one.includes("deed-scratch"));
  assert.ok(line, "角色包写出了临时区在哪");
  const scratch = line.trim();
  assert.ok(!path.resolve(scratch).startsWith(path.resolve(cwd) + path.sep), "临时区在仓库外：" + scratch);
  // 六句话各是一个边界：少一句要红（不是"写了就算"）。
  for (const one of [
    "仓库里的东西一个字节都别动",
    "别改账本",
    "不能提交",
    "别替作者修",
    "每条结论与发现都要配复现路径",
    "不通过 = 至少一条没达成",
  ])
    assert.ok(guide.includes(one), "角色包里少了这一句：" + one);

  // 结论一落，临时区连同里面的一切一起没了。
  assert.equal(answer(cwd, "S01.1", { verdict: "不通过", rows: [{ id: "T1", verdict: "unmet", note: "没做到" }], why: "没做到" }).status, 0);
  assert.equal(fs.existsSync(scratch), false, "结论落地时临时区被删掉");
});

// 交付记录里的那三样只服务当场核对与不重跑：审查清单里不出现它们（尤其是指纹）。
test("the review sheet carries the claim, not the byte counts or fingerprints", () => {
  const cwd = workspace("sheet-hides-hashes");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "做一", "跑得通");
  deliverTask(cwd, "T1", "跑：跑得通", { file: "a.md" });
  assert.equal(startReview(cwd, "S01.1").status, 0);
  const sheet = fs
    .readdirSync(path.join(cwd, ".deed", "review"))
    .filter((one) => /\.md$/u.test(one) && !/-reviewer\.md$/u.test(one) && !/-answer\.md$/u.test(one))
    .map((one) => fs.readFileSync(path.join(cwd, ".deed", "review", one), "utf8"))
    .pop();
  assert.doesNotMatch(sheet, /sha256|[0-9a-f]{16}/u, "清单里没有指纹");
});

// 不合格那一判同样只问卷子上的条目：这一期别处的活不该把 fail 挡住。
test("a fail verdict is asked of the sheet's items, not of everything in the period", () => {
  const cwd = workspace("fail-outside-sheet");
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
  addTask(cwd, "做一", "跑得通");
  fs.writeFileSync(path.join(cwd, "core.mjs"), "x\n");
  deliverTask(cwd, "T1", "跑：跑得通", { file: "core.mjs" });
  assert.equal(startReview(cwd, "S01.1").status, 0);
  // 卷子外新加并交掉一条：段由活关着，它自己落在 S01.2，不在这一份上。
  addTask(cwd, "后来的一条", "也算跑通");
  fs.writeFileSync(path.join(cwd, "core.mjs"), "x2\n");
  deliverTask(cwd, "T2", "跑：也行", { file: "core.mjs" });
  const fail = answer(cwd, "S01.1", { verdict: "不通过", rows: [{ id: "T1", verdict: "unmet", note: "没做到" }], why: "没做到" });
  assert.equal(fail.status, 0, fail.stdout + fail.stderr);
});

// 打回的返工只重开被点名的条目：其余交付不重判，重审清单上它们只留一行「判定沿用」。
test("a fail reopens what it named, and the next sheet does not re-expand the rest", () => {
  const cwd = workspace("fail-names-one");
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
  addTask(cwd, "做一", "跑得通");
  addTask(cwd, "做二", "也跑得通");
  fs.writeFileSync(path.join(cwd, "core.mjs"), "x\n");
  deliverTask(cwd, "T1", "跑：T1", { file: "core.mjs" });
  fs.writeFileSync(path.join(cwd, "core.mjs"), "y\n");
  deliverTask(cwd, "T2", "跑：T2", { file: "core.mjs" });
  assert.equal(startReview(cwd, "S01.1").status, 0);
  const fail = answer(cwd, "S01.1", { verdict: "不通过", rows: [{ id: "T1", verdict: "met" }, { id: "T2", verdict: "unmet", note: "T2 没做到" }], why: "T2 没做到" });
  assert.equal(fail.status, 0, fail.stdout + fail.stderr);

  fs.writeFileSync(path.join(cwd, "core.mjs"), "y2\n");
  deliverTask(cwd, "T2", "跑：改了一版", { file: "core.mjs" });
  assert.equal(startReview(cwd, "S01.1").status, 0, "重审清单");
  const doc = fold(readEvents(cwd));
  const sheet = doc.sessions[0].briefs.at(-1);
  assert.deepEqual(sheet.tasks, ["T2"], "只展开被点名的那条；T1 的判定沿用");
});

// 出清单不再只在面板上按：条件满足时 agent 自己判断（第 42 版）。闸表还是那一张——
// 手上已经有一份在判，第二份不该落；这一句由 core/policy/gates 说，命令面只把它交回来。
test("an agent may hand out a sheet itself, and the same gate still says when not to", () => {
  const cwd = workspace("sheet-self-serve");
  deed(cwd, "init", "--said", "开始");
  addTask(cwd, "出清单", "这一段能自己出清单");
  deliverTask(cwd, "T1", "跑了 3 条", { run: 'node -e "process.exit(0)"' });

  const first = deed(cwd, "review", "--segment", "S01.1");
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /审查清单 · \.deed\/review\/S01\.1-\d+\.md/);
  assert.match(first.stdout, /这几条在结论落下之前先别改/, "出清单的代价要先说出来");
  const brief = readEvents(cwd).filter((one) => one.k === "review.brief").at(-1);
  assert.equal(brief.via, "cmd", "通道记号：这一行是命令写的");
  assert.equal(brief.by, "agent");

  const second = deed(cwd, "review", "--segment", "S01.1");
  assert.equal(second.status, 1);
  assert.match(second.stderr, /S01\.1 的清单交出去了，正在判/);
});
