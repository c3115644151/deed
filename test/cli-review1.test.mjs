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
import {
  CLI, OFF, deed, later, gate, judgeAll, judgeHere, signHere, kinds, briefs, proof,
  addTask, deliverTask, dropTask, writeLines, planFile, writePlan, readPlan, freshPlan, startReview,
  answer, answerPath, moreSegments, acceptDir, globalDir, relAccept , boot} from "./support/cli.mjs";

// 门命令是一行 shell：node 的路径带空格时也得整体引起来，否则测试 machine 一换就红。
const NODE = '"' + process.execPath + '"';


// 结论不锁段：一条活交完，段自己关；后来的事自己开一段，上一段的结论不因此变旧。
test("a conclusion no longer gates the segment, and later work opens a new one", () => {
  const cwd = workspace("judge-behind");
  boot(cwd, "开始");
  addTask(cwd, "先做一条", "跑得通");
  deliverTask(cwd, "T1", "跑了：跑得通");
  const started = startReview(cwd, "S01.1");
  assert.equal(started.status, 0, "交完之后还能回头看这一段");
  const passed = answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] });
  assert.equal(passed.status, 0, passed.stderr + "第一份判通过");
  assert.match(passed.stdout, /结论已记录/u, "结论落下就完了：不关段、也不再等谁");
  const doc = fold(readEvents(cwd));
  assert.notEqual(doc.sessions[0].segments[0].closedAt, null, "活都有着落：这一段已经关了");
  assert.match(deed(cwd, "state").stdout, /签收/u, "没有判决那一层：下一步就是签收");

  // 已经关上的段不收新条目：后来的事自己开一段。
  assert.doesNotMatch(readPlan(cwd), /^## 段 S01\.1$/mu, "关上的段已经折成一行注释，不在草稿里");
  const text = readPlan(cwd).replace(
    /^## （这一段的活都结束了：写在这里的 \? 会开下一段）$/mu,
    "## 段 S01.1\n\n- ? 后来的一条\n  标准：看：b.txt 在（命令退出 0）",
  );
  writePlan(cwd, text);
  const refused = deed(cwd, "submit");
  assert.equal(refused.status, 1, "关上的段不收新条目");
  assert.match(refused.stderr, /已经关闭/u);

  fs.writeFileSync(path.join(cwd, "b.txt"), "b\n");
  assert.equal(addTask(cwd, "后来的一条", "b.txt 在").status, 0);
  assert.equal(deliverTask(cwd, "T2", "写了 b.txt", { file: "b.txt" }).status, 0);
  const again = fold(readEvents(cwd));
  assert.equal(again.sessions[0].segments[1].id, "S01.2", "后来的事落在新的一段");
  assert.equal(again.sessions[0].segments[0].closedAt !== null, true, "旧的那一段照旧关着");
  assert.equal(again.sessions[0].segments[0].verdict, "pass", "S01.1 的结论还立着，后来的事不改它");
});

test("a delivery still needs its own words, and a review is optional now", () => {
  const cwd = workspace("gates");
  boot(cwd, "改重放函数");
  proof(cwd, "fold.mjs");
  assert.equal(addTask(cwd, "改重放函数", "同样的账本折出同样的文档").status, 0);
  // 勾上却没有写 交付：一行记录都没有，这条不算交付。
  const bare = deliverTask(cwd, "T1", "", { file: "fold.mjs" });
  assert.equal(bare.status, 1, "没有交付记录不算交付");
  assert.match(bare.stderr, /没有写一行 交付/u, "拒的原因还是同一条：勾上了，但没有交付记录");
  assert.equal(deliverTask(cwd, "T1", "node --test 25/25", { file: "fold.mjs" }).status, 0);
  // 活交完，段自己关；审查是可选的，不挡签收。
  assert.match(deed(cwd, "state").stdout, /签收/u, "活都有着落：没有谁在等结论");
  assert.equal(deed(cwd, "review", "--segment", "S01.1").status, 0, "想审就自己出一份清单");
  const passed = answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] });
  assert.equal(passed.status, 0, passed.stderr);
  assert.match(passed.stdout, /结论已记录/u, "审查只写结论，不关段");
  const sign = signHere(cwd, "可以");
  assert.equal(sign.status, 0, sign.stdout + sign.stderr);
});

test("handing the brief out is a fact, and a verdict answers that document", () => {
  const cwd = workspace("brief");
  boot(cwd, "开始");
  proof(cwd, "serve.mjs");
  addTask(cwd, "写服务", "能推事件");
  deliverTask(cwd, "T1", "curl 200", { file: "serve.mjs" });
  const handed = startReview(cwd);
  assert.equal(handed.status, 0, "只出清单不需要结论");
  const out = readEvents(cwd).filter((one) => one.k === "review.brief");
  assert.equal(out.length, 1, "交出去这件事本身记一条事件");
  const first = briefs(cwd).sort();
  assert.equal(first.length, 3, "三份一起交出去：清单、角色包与结论文件");
  const sheet = first.find((name) => !name.endsWith("-reviewer.md") && !name.endsWith("-answer.md"));
  const pack = first.find((name) => name.endsWith("-reviewer.md"));
  const answerFile = first.find((name) => name.endsWith("-answer.md"));
  assert.match(sheet, /^S01\.1-.*\.md$/);
  assert.equal(out[0].brief, relAccept(cwd, sheet), "账本记的是审查者拿到的那一份");
  assert.equal(out[0].guide.endsWith(pack), true, "角色包记在同一个目录下");
  assert.equal(out[0].answer.endsWith(answerFile), true, "结论文件也记在那一行：结论从它读回来");
  assert.equal(out[0].guideDigest, undefined, "账本只记交出去的那几份文件，不再记指纹");
  assert.match(fs.readFileSync(path.join(acceptDir(cwd), pack), "utf8"), /不信交付记录，逐条复跑/);

  const text = fs.readFileSync(path.join(acceptDir(cwd), sheet), "utf8");
  assert.ok(text.includes("- 标准：看：能推事件"));
  assert.match(text, /- 交付†：curl 200/u, "没有可核的命令的交付带 †");
  assert.match(text, /deed review --submit/u, "清单自己说清怎么把结论写回来");
  const template = fs.readFileSync(path.join(acceptDir(cwd), answerFile), "utf8");
  assert.match(template, /结论：通过 \/ 结论：不通过 \/ 结论：跳过/u, "结论文件里预填了那三种写法");
  // 默认值不能是放行：模板只预填号与标题，判定留空，--submit 会因此拒。
  assert.doesNotMatch(template, /- T1 写服务 达成$/mu, "判定不预填");
  assert.match(template, /^- T1 写服务$/mu, "号与标题预填，判断留给人填");
  // 没人回答的那份还在手上：再要一次只是把路径再报一遍，不是再写一份。
  const twice = startReview(cwd);
  assert.equal(twice.status, 0);
  assert.match(twice.stdout, /已经出过/);
  assert.equal(briefs(cwd).length, 3, "没答的那三份还在手上，不再写一份");
  assert.equal(readEvents(cwd).filter((one) => one.k === "review.brief").length, 1);
  assert.match(deed(cwd, "state").stdout, /等待结论/, "下一步是结论，不是又一份清单");
  // 结论回答的是交出去的那份，现场不会再写一份。
  const failed = answer(cwd, "S01.1", {
    verdict: "不通过",
    rows: [{ id: "T1", verdict: "unmet", note: "没有并发记录" }],
    extra: ["没有并发记录"],
    why: "没有并发记录",
  });
  assert.equal(failed.status, 0, failed.stderr);
  const logged = readEvents(cwd).find((one) => one.k === "review.log");
  assert.equal(logged.verdict, "fail");
  assert.equal(logged.segment, "S01.1");
  assert.equal(logged.brief, relAccept(cwd, sheet));
  assert.equal(logged.briefDigest, undefined, "结论不再对清单的指纹");
  assert.deepEqual(logged.findings, ["没有并发记录"]);
  assert.deepEqual(fold(readEvents(cwd)).sessions[0].reviews[0].rework, ["T1"], "要退回的那条由「没达成」推出来");
  assert.equal(briefs(cwd).length, 3, "写结论不再现写一份");
});


// 结论文件写错不猜：整批不落，并指出是文件里哪一行——改一半落一半，读的人会以为那就是结论。
test("a malformed answer file is refused whole, with the line that broke it", () => {
  const cwd = workspace("answer-lines");
  boot(cwd, "开始");
  addTask(cwd, "做一", "跑得通");
  deliverTask(cwd, "T1", "跑了：跑得通");
  startReview(cwd, "S01.1");
  const file = answerPath(cwd, "S01.1");
  const lines = fs.readFileSync(file, "utf8").split("\n");
  const at = lines.findIndex((one) => /^- T1 /u.test(one));
  lines[at] = lines[at].replace(/ 达成$/u, " 差不多");
  fs.writeFileSync(file, lines.join("\n"));
  const refused = deed(cwd, "review", "--segment", "S01.1", "--submit");
  assert.equal(refused.status, 1, "写错一处就整批不落");
  assert.match(refused.stderr, new RegExp("第 " + (at + 1) + " 行"), "说清是文件里哪一行");
  assert.match(refused.stderr, /行尾没有判断/u);
  assert.equal(readEvents(cwd).filter((one) => one.k === "review.log").length, 0, "一条结论都没落");
});

// 出清单是账本事实：结论要能回答"读的是哪一份"，就只能在交出去过之后落。
test("a verdict needs a brief that was handed out first", () => {
  const cwd = workspace("no-brief");
  boot(cwd, "开始");
  proof(cwd, "serve.mjs");
  addTask(cwd, "写服务", "能推事件");
  deliverTask(cwd, "T1", "curl 200", { file: "serve.mjs" });
  const early = deed(cwd, "review", "--segment", "S01.1", "--submit");
  assert.equal(early.status, 1, "没交出去过，就没有可回答的那一份");
  assert.match(early.stderr, /没有等结论的清单/);
  const dir = acceptDir(cwd);
  assert.equal(fs.existsSync(dir) ? fs.readdirSync(dir).length : 0, 0, "被拒的结论不留草稿");
});


test("signing needs the segments closed, and the user own words", () => {
  const cwd = workspace("sign");
  boot(cwd, "开始");
  assert.equal(signHere(cwd, "可以").status, 1, "什么都没交付不能签收");
  addTask(cwd, "写文档", "读完能上手");
  deliverTask(cwd, "T1", "写完了", { file: "docs/a.md" });
  // 最后一条活着了落，段自己关：没有「封存」这一步。
  const sealed = deed(cwd, "review", "--skip", "--why", "只改了文档，没什么可审的");
  assert.equal(sealed.status, 1, "封存退场了");
  assert.match(sealed.stderr, /--skip|退场/u);
  assert.equal(signHere(cwd, "可以，就这样", { title: "上手" }).status, 0, "段关了、每条都有着落，就签得动");
  const signed = readEvents(cwd).find((one) => one.k === "sign");
  assert.equal(signed.words, "可以，就这样");
  assert.equal(signed.title, "上手");
  // 原话可空：签收记的是谁、什么时候。空着写 "" 也成立——
  // 从前校验把空串当成缺字段，闸开着也按不动（board.test 那条是同一个规矩的另一半）。
  const again = workspace("sign-empty-words");
  boot(again, "空话也算话");
  addTask(again, "写文档", "读完能上手");
  deliverTask(again, "T1", "写完了", { file: "docs/a.md" });
  assert.equal(signHere(again, "", { title: "没有原话" }).status, 0, "原话空着也签得动");
  assert.equal(readEvents(again).find((one) => one.k === "sign").words, "");
});

// 判决与封存的产生端都退场了；人的动作只剩签收，而它不在命令行上。
// 账本按通道记，不靠自报名字。
test("sealing and judging are gone, and signing is not on the command line at all", () => {
  const cwd = workspace("name-it");
  boot(cwd, "开始");
  addTask(cwd, "写文档", "读完能上手");
  deliverTask(cwd, "T1", "写完了", { file: "docs/a.md" });
  const sealed = deed(cwd, "review", "--skip", "--why", "只改了文档");
  assert.equal(sealed.status, 1, "封存退场了");
  assert.match(sealed.stderr, /--skip|退场/u);
  const refusedJudge = deed(cwd, "judge", "S01.1");
  assert.equal(refusedJudge.status, 1, "判决退场了：没有这个动作");
  assert.match(refusedJudge.stderr, /没有这个动作/u);
  moreSegments(cwd, 3);
  const unknown = deed(cwd, "review", "--all");
  assert.equal(unknown.status, 1, "没有整期这一档：--all 只是个认不出的开关");
  assert.match(unknown.stderr, /不认 --all/u);
  const typed = deed(cwd, "sign", "--words", "可以");
  assert.equal(typed.status, 1, "签收只在面板上");
  assert.match(typed.stderr, /面板/);
  assert.equal(readEvents(cwd).filter((one) => one.k === "sign").length, 0, "被拒的签收一行都不落");
});


// The gates are the host commands, run in the order the config declares.
test("the declared gates run in order and a failing one stops the run", () => {
  const cwd = workspace("gate-run");
  boot(cwd, "开始");
  const configFile = path.join(cwd, ".deed", "config.json");
  const config = JSON.parse(fs.readFileSync(configFile, "utf8"));
  config.gates = {
    commit: [NODE + " -e \"require('fs').writeFileSync('mark.txt','ran')\""],
    check: [NODE + " -e \"process.exit(7)\""],
  };
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
  assert.equal(deed(cwd, "init", "--force", "--why", "测试里加两道门").status, 0, "门要记账才生效");
  const passed = deed(cwd, "check", "--gates", "commit");
  assert.equal(passed.status, 0, passed.stderr);
  assert.equal(fs.readFileSync(path.join(cwd, "mark.txt"), "utf8"), "ran");
  const failed = deed(cwd, "check", "--gates");
  assert.equal(failed.status, 1, "第二条命令失败就要停");
  assert.match(failed.stderr, /门 check 没过/);
});


test("a workspace with no declared gates says so, instead of blaming a gate", () => {
  const cwd = workspace("gate-empty");
  boot(cwd, "开始");
  const run = deed(cwd, "check", "--gates");
  assert.equal(run.status, 1);
  assert.match(run.stderr, /这个工作区没有门/);
});


test("a gate is a ledger fact: writing it in the file and not recording it runs nothing", () => {
  const cwd = workspace("config-gate");
  boot(cwd, "开始");
  const configFile = path.join(cwd, ".deed", "config.json");
  const config = JSON.parse(fs.readFileSync(configFile, "utf8"));
  config.gates = { commit: [NODE + ' -e "require(\'fs\').writeFileSync(\'mark.txt\',\'ran\')"'] };
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
  const silent = deed(cwd, "check", "--gates");
  assert.equal(silent.status, 1, "文件里的门还没记账");
  assert.match(silent.stderr, /没有门/);
  assert.equal(deed(cwd, "init", "--force", "--why", "加一道提交门").status, 0);
  assert.equal(deed(cwd, "check", "--gates").status, 0);
  assert.equal(fs.readFileSync(path.join(cwd, "mark.txt"), "utf8"), "ran");
});


// 被点名的活改主意不做了，交付就没有可结清的东西：结论落得下来，但它必须说出这件事。
test("a named entry that was given up settles, and the verdict says so", () => {
  const cwd = workspace("verdict-dropped");
  boot(cwd, "改重放函数");
  proof(cwd, "fold.mjs");
  addTask(cwd, "改重放", "同账本同文档");
  deliverTask(cwd, "T1", "node --test", { file: "fold.mjs" });
  startReview(cwd, "S01.1");
  assert.equal(
    answer(cwd, "S01.1", { verdict: "不通过", rows: [{ id: "T1", verdict: "unmet", note: "没有并发记录" }], why: "没有并发记录" }).status,
    0,
  );
  assert.equal(dropTask(cwd, "T1", "这一期不做了：重放改到下一期").status, 0);
  const step = deed(cwd, "state");
  assert.match(step.stdout, /签收/u, "放弃也是着落：这一段自己关了，下一步是签收");
  startReview(cwd, "S01.1");
  const after = answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] });
  assert.equal(after.status, 0, after.stderr);
  assert.match(after.stdout, /被点名但已放弃 · T1 · 这一期不做了/);
  assert.match(after.stdout, /结论已记录/);
  const logged = readEvents(cwd).find((one) => one.k === "review.log" && one.verdict === "pass");
  assert.deepEqual(logged.gaveUp, [{ id: "T1", why: "这一期不做了：重放改到下一期" }], "放弃与理由要进账本：只印在终端里，读账本的人看不到");
  const sheet = fs.readFileSync(path.join(cwd, logged.brief), "utf8");
  assert.match(sheet, /- 放弃：这一期不做了/, "审查者已发出的那份要看得出为什么放弃");
});


test("a verdict cannot answer work that has not been delivered yet", () => {
  const cwd = workspace("verdict-early");
  boot(cwd, "开始");
  addTask(cwd, "写服务", "能推事件");
  addTask(cwd, "写页面", "看得懂");
  deliverTask(cwd, "T1", "curl 200", { file: "core/serve.mjs" });
  // 清单是「结论的对象」：还有一条没交付，就没有可判的卷子，出清单这一步先拒。
  const early = startReview(cwd, "S01.1");
  assert.equal(early.status, 1, "还有一条没交付，清单没有可判的对象");
  assert.match(early.stderr, /没交付/);
  const dir = acceptDir(cwd);
  assert.equal(fs.existsSync(dir) ? fs.readdirSync(dir).length : 0, 0, "被拒的清单不留草稿：没人会读的卷子不该躺在磁盘上");
});








test("a pass closes nothing by itself: the segment is already closed by its work, and later work opens a new one", () => {
  const cwd = workspace("verdict-stale");
  boot(cwd, "开始");
  proof(cwd, "replay.mjs");
  addTask(cwd, "改重放", "同账本同文档");
  deliverTask(cwd, "T1", "node --test", { file: "replay.mjs" });
  assert.equal(startReview(cwd, "S01.1").status, 0);
  assert.equal(answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] }).status, 0);
  assert.match(deed(cwd, "state").stdout, /签收/, "结论落下之后下一步就是签收");
  // 再想起一件事：它自己开 S01.2，上一段的结论不会因此变旧。
  freshPlan(cwd);
  const laterLines = readPlan(cwd).replace(/\s*$/u, "").split("\n");
  const laterAt = laterLines.findIndex((one) => /^## （/u.test(one));
  writePlan(cwd, [...laterLines.slice(0, laterAt), "", "## ", "", "- ? 再改一处", "  标准：看：还是一样（命令退出 0）"].join("\n") + "\n");
  assert.equal(deed(cwd, "submit").status, 0);
  assert.equal(deliverTask(cwd, "T2", "又跑一遍", { file: "core/fold.mjs" }).status, 0);
  const state = deed(cwd, "state");
  assert.match(state.stdout, /S01\.2/, "后来的事落在新的一段");
  assert.doesNotMatch(state.stdout, /结论过期/, "S01.1 的结论回答的是它自己那几条，不会因为后来的事变旧");
  // 审查是可选的：S01.2 没有结论，签收照样成立。
  const sign = signHere(cwd, "可以");
  assert.equal(sign.status, 0, sign.stdout + sign.stderr);
});


// 推翻这个动作已经不收了（含义第 22 版）：旧账本里那一行照读成历史，命令面再也写不出来。
test("an overturned conclusion written into an old ledger still reads, and nothing writes one", () => {
  const cwd = workspace("rework-void");
  boot(cwd, "开始");
  proof(cwd, "replay.mjs");
  addTask(cwd, "改重放", "同账本同文档");
  deliverTask(cwd, "T1", "node --test", { file: "replay.mjs" });
  startReview(cwd, "S01.1");
  assert.equal(answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] }).status, 0);
  assert.match(deed(cwd, "state").stdout, /签收/, "结论落下、活也有着落：下一步是签收");
  // 手工把一行旧事件写进账本：那时这条动作还在。
  const logDir = globalDir(cwd);
  const name = fs.readdirSync(logDir).find((one) => one.endsWith(".jsonl"));
  const file = path.join(logDir, name);
  const old = fs.readFileSync(file, "utf8").split("\n").filter(Boolean);
  const last = JSON.parse(old.at(-1));
  old.push(JSON.stringify({ v: 4, at: new Date(Date.now() + 1000).toISOString(), k: "review.overturn", s: "S01", review: "R1", why: "旧账本里那一行", by: "user" }));
  fs.writeFileSync(file, old.join("\n") + "\n");
  const review = fold(readEvents(cwd)).sessions[0].reviews[0];
  assert.equal(review.voidedAt !== null, true, "作废的那条留着，只是不再算");
  assert.match(deed(cwd, "state").stdout, /签收/, "结论作废了也不挡签收：审查是可选的，段只由活关");
  const signed = signHere(cwd, "可以");
  assert.equal(signed.status, 0, signed.stderr);
  // 命令面没有这条路：写一条新的会被账本拒。
  assert.equal(deed(cwd, "judge", "--overturn", "R1", "--why", "再来一次").status, 1);
  assert.equal(readEvents(cwd).filter((one) => one.k === "review.overturn").length, 1, "没有第二条");
  assert.ok(last);
});


// 「哪些路径必须审」这条声明撤掉了（§17.4）：init 不再收 --review/--exempt，
// 强制重来只剩门与端口两格，记账与 --why 的要求见下面那条门用例。


test("a gate command is run in order, and the first failure stops it", () => {
  const cwd = workspace("gates");
  boot(cwd, "开始");
  const config = JSON.parse(fs.readFileSync(path.join(cwd, ".deed", "config.json"), "utf8"));
  config.gates = { commit: [NODE + ' -e "process.exit(0)"', NODE + ' -e "process.exit(3)"'] };
  fs.writeFileSync(path.join(cwd, ".deed", "config.json"), JSON.stringify(config, null, 2));
  assert.equal(deed(cwd, "init", "--force", "--why", "两道门").status, 0, "门要记账才生效");
  const gate = deed(cwd, "check", "--gates");
  assert.equal(gate.status, 1);
  assert.match(gate.stderr, /退出码 3/);
});

// 角色包是审查者唯一的规矩来源：它说"怎么动手"的那几句要有用例盯着。
// 少一句就红——审查者没人可问，缺一条他就得自己猜边界。
test("the reviewer pack says how to work: experiments outside, zero change inside", () => {
  const cwd = workspace("guide-how-to-work");
  boot(cwd, "开始");
  addTask(cwd, "改一条判断", "同样的账本折出同样的文档");
  assert.equal(deliverTask(cwd, "T1", "跑：跑得通").status, 0);
  assert.equal(startReview(cwd, "S01.1").status, 0);
  const dir = acceptDir(cwd);
  const pack = fs
    .readdirSync(dir)
    .filter((one) => one.endsWith("-reviewer.md"))
    .map((one) => fs.readFileSync(path.join(dir, one), "utf8"))
    .at(-1);
  for (const line of [
    "## 你怎么动手",
    "可以跑任何命令",
    "把整个工作区复制到临时区做破坏性实验",
    "仓库里的东西一个字节都别动",
    "别改账本",
    "别替作者修",
    "每条结论与发现都要配复现路径",
  ])
    assert.ok(pack.includes(line), "角色包里少了这一句：" + line);
});


// T182：清单要写厚——每条带着自己的背景，抬头说清接的是上一份结论里的哪一句。
// 审查者手里没有这一段的对话，薄清单会逼他去翻账本，翻到的还是作者自己写的交付记录。
test("the sheet carries each entry's background and what the last verdict named", () => {
  const cwd = workspace("thick-sheet");
  boot(cwd, "开始");
  const planned = deed(cwd, "plan");
  assert.equal(planned.status, 0, "先出草稿：" + planned.stdout + planned.stderr);
  fs.writeFileSync(path.join(cwd, "a.txt"), "a\n");
  const lines = readPlan(cwd).replace(/\s*$/u, "").split("\n");
  const at = lines.findIndex((one) => /^## （/u.test(one));
  const head = at >= 0 ? lines.slice(0, at) : lines;
  head.push("", "- ? 改一处判断", "  背景：这一处判断被两处调用，改动会连带另一条路", "  标准：看：a.txt 在（命令退出 0）");
  writePlan(cwd, head.join("\n"));
  const added = deed(cwd, "submit");
  assert.equal(added.status, 0, "新条目落进这一段：" + added.stdout + added.stderr);
  deliverTask(cwd, "T1", "跑了：在");

  assert.equal(startReview(cwd, "S01.1").status, 0);
  const sheetsIn = (dir) => fs.readdirSync(dir).filter((one) => /\.md$/u.test(one) && !/-reviewer\.md$/u.test(one) && !/-answer\.md$/u.test(one));
  const first = fs.readFileSync(path.join(acceptDir(cwd), sheetsIn(acceptDir(cwd)).at(-1)), "utf8");
  assert.match(first, /- 背景：这一处判断被两处调用/u, "清单上带着这一条的背景");

  const failed = answer(cwd, "S01.1", { verdict: "不通过", rows: [{ id: "T1", verdict: "unmet", note: "只改了左半边" }], why: "只改了左半边" });
  assert.equal(failed.status, 0, failed.stdout + failed.stderr);
  fs.writeFileSync(path.join(cwd, "a.txt"), "a2\n");
  deliverTask(cwd, "T1", "改了两处：a.txt 与 b.txt 都在");

  assert.equal(startReview(cwd, "S01.1").status, 0, "被点名的那条重交之后另出一份");
  // 两份清单按写盘先后取：名字里的"-2"是撞了同一秒才加的，满载机器上第二份常落到下一秒，
  // 按名字找 -2 会找不到（这套用例在并发里红过一次，正是这个原因）。
  const sheets = fs
    .readdirSync(acceptDir(cwd))
    .filter((one) => /\.md$/u.test(one) && !/-reviewer\.md$/u.test(one) && !/-answer\.md$/u.test(one))
    .map((one) => ({ one, at: fs.statSync(path.join(acceptDir(cwd), one)).mtimeMs }))
    .sort((a, b) => a.at - b.at);
  assert.equal(sheets.length, 2, "这一段出了两份清单");
  const second = fs.readFileSync(path.join(acceptDir(cwd), sheets.at(-1).one), "utf8");
  assert.match(second, /## 上一份结论点了哪几条/u, "抬头说清接的是哪一句");
  assert.match(second, /点名：T1/u);
  assert.match(second, /只改了左半边/u, "带着它当时说的那句话");
  assert.match(second, /已重交：T1/u, "这一条已经按它重交");
});


// T184：一期有一个强制出口（D9）——当事人明知还有没结清的，也要把这一期收掉。
// 它是「带着标记的签收」，不是「完全归档」：验收屏写着强制签收，此后不再往里接收交付。
test("a period can be force-signed with its mark, and then takes no more work", () => {
  const cwd = workspace("force-sign");
  boot(cwd, "开始");
  assert.equal(deed(cwd, "plan").status, 0);
  fs.writeFileSync(planFile(cwd), "# 这一期要做成什么\n\n## 段\n- ? 没做完的事\n  标准：看：跑得通（命令退出 0）\n", "utf8");
  assert.equal(deed(cwd, "submit").status, 0, "一条没做的条目开出了这一段");

  // 不写那句话就不收：账本上要留着当事人自己说的那一句。
  const silent = deed(cwd, "sign", "--force");
  assert.equal(silent.status, 1);
  assert.match(silent.stderr, /--words/u);

  // 不带 --yes 只提醒一次：把将记下的东西说一遍，一个字不进账本。
  const warn = deed(cwd, "sign", "--force", "--words", "这一期到此为止");
  assert.equal(warn.status, 1);
  assert.match(warn.stderr, /--yes/u);

  const forced = deed(cwd, "sign", "--force", "--words", "这一期到此为止", "--yes");
  assert.equal(forced.status, 0, forced.stderr);
  assert.match(forced.stdout, /强制签收/u);
  const doc = fold(readEvents(cwd));
  const one = doc.sessions[0];
  assert.equal(one.closeKind, "signed", "它是签收，不是归档");
  assert.equal(one.sign.forced, true, "标记留在账本上");
  assert.equal(one.sign.words, "这一期到此为止");
  assert.match(deed(cwd, "state").stdout, /强制签收/u, "状态屏说得出这是哪一种收场");

  // 收掉之后不再往里交活。
  const after = deed(cwd, "submit");
  assert.equal(after.status, 1, "这一期已经结束");
});


// T185：执行者能对着一条判定说话（O3）。解释不判对错、不改那条判定——
// 判与答都在账本上，读的人看得见分歧；下一次清单把它印在被点名的那一条下面。
test("the one who did the work may answer a verdict, and the answer stays beside it", () => {
  const cwd = workspace("rebut");
  boot(cwd, "开始");
  assert.equal(deed(cwd, "plan").status, 0);
  fs.writeFileSync(path.join(cwd, "a.txt"), "a\n");
  let plan = readPlan(cwd).replace(/## （[\s\S]*$/u, "");
  plan += "- ? 做一\n  标准：看：a.txt 在（命令退出 0）\n";
  writePlan(cwd, plan);
  assert.equal(deed(cwd, "submit").status, 0);
  assert.equal(deliverTask(cwd, "T1", "写了 a.txt").status, 0);
  assert.equal(startReview(cwd, "S01.1").status, 0);
  const failed = answer(cwd, "S01.1", { verdict: "不通过", rows: [{ id: "T1", verdict: "unmet", note: "只改了左半边" }], why: "只改了左半边" });
  assert.equal(failed.status, 0, failed.stdout + failed.stderr);
  const before = fold(readEvents(cwd)).sessions[0].reviews.at(-1);

  // 说清自己的做法：它不改那条判定。
  const spoke = deed(cwd, "review", "--segment", "S01.1", "--rebut", "R1", "--on", "T1", "--why", "被调的那半边本来就不该动");
  assert.equal(spoke.status, 0, spoke.stdout + spoke.stderr);
  assert.match(spoke.stdout, /解释/u);
  const doc = fold(readEvents(cwd));
  assert.equal(doc.sessions[0].reviews.at(-1).verdict, before.verdict, "判定一个字都没改");
  assert.equal(doc.sessions[0].rebuts.length, 1);
  assert.equal(doc.sessions[0].rebuts[0].on, "T1");

  // 点错条目就收：解释要落在你真说过话的那一条下面。
  const wrong = deed(cwd, "review", "--segment", "S01.1", "--rebut", "R1", "--on", "T9", "--why", "说错了");
  assert.equal(wrong.status, 1);
  assert.match(wrong.stderr, /T9/u);

  // 对着一个账本上没有的判定说话也要收：清单会印「解释（对 R9）」，
  // 读的人回头去找 R9，找不到（实测过一次：写着 R1，那一段一条结论都没有）。
  const noSuch = deed(cwd, "review", "--segment", "S01.1", "--rebut", "R9", "--on", "T1", "--why", "根本没这条判定");
  assert.equal(noSuch.status, 1, "没有这个 R 号就拒");
  assert.match(noSuch.stderr, /没有 R9 这条判定/u);
  assert.equal(fold(readEvents(cwd)).sessions[0].rebuts.length, 1, "账本上不多一条解释");

  // 重交出下一份：这句话印在被点名的那一条下面。
  fs.writeFileSync(path.join(cwd, "a.txt"), "a2\n");
  assert.equal(deliverTask(cwd, "T1", "改完了").status, 0);
  const next = deed(cwd, "review", "--segment", "S01.1");
  assert.equal(next.status, 0, next.stdout + next.stderr);
  // 按写盘先后取最新那份：文件名里带 -2 的那种排在 .md 之前，按名字排不出先后。
  const files = fs
    .readdirSync(acceptDir(cwd))
    .filter((one) => /\.md$/u.test(one) && !/-reviewer\.md$/u.test(one) && !/-answer\.md$/u.test(one))
    .map((one) => ({ one, at: fs.statSync(path.join(acceptDir(cwd), one)).mtimeMs }))
    .sort((a, b) => a.at - b.at);
  const second = fs.readFileSync(path.join(acceptDir(cwd), files.at(-1).one), "utf8");
  assert.match(second, /- 解释（对 R1）.*被调的那半边本来就不该动/u, "下一份清单带着这句话");
});
// 段号自己就能定位这一期：审另一份不必先切焦点（外部反馈 F26）。
// 从前这里只认「当前聚焦」那一份，审 S04.1 要先 deed focus S04、审完再 focus 回来。
test("a segment id finds its own period, so review does not need the focus", () => {
  const cwd = workspace("review-by-segment");
  assert.equal(boot(cwd, "第一期").status, 0);
  addTask(cwd, "一", '看："a"');
  assert.equal(deliverTask(cwd, "T1", "写了一").status, 0);
  assert.equal(deed(cwd, "open", "--goal", "第二期").status, 0);
  addTask(cwd, "二", '看："b"');
  assert.equal(deliverTask(cwd, "T2", "写了二").status, 0);
  // 焦点在第二期，审的是第一期的段。
  const sheet = deed(cwd, "review", "--segment", "S01.1");
  assert.equal(sheet.status, 0, sheet.stderr);
  const brief = readEvents(cwd).find((one) => one.k === "review.brief");
  assert.equal(brief.s, "S01", "清单落在段所属的那一份档案上");
  assert.equal(fold(readEvents(cwd)).sessions[1].briefs.length, 0, "焦点那一份不多一份清单");
  // 段号写错时一次列出有的那些，不再说「会话 S02 里没有段」。
  const wrong = deed(cwd, "review", "--segment", "S09.9");
  assert.equal(wrong.status, 1);
  assert.match(wrong.stdout + wrong.stderr, /账本里没有段 S09\.9：有的是 S01\.1、S02\.1/u);
});

// 写结论文件的人与把结论记进账本的人可以不是同一个（外部反馈 F29）。
// --as 记的是后者：账本从此分得出「审查者写了什么」与「谁把它记下的」。
test("the ledger records who put the verdict in, not only who wrote it", () => {
  const cwd = workspace("review-recorded-by");
  assert.equal(boot(cwd, "结论由谁记账").status, 0);
  addTask(cwd, "写一条能被验的点", '看："a"');
  assert.equal(deliverTask(cwd, "T1", "写完了").status, 0);
  assert.equal(deed(cwd, "review", "--segment", "S01.1").status, 0);
  // answer() 自己就是那一下 --submit：这里把「谁记的账」一起交进去。
  const logged = answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }], as: "qa-lead" });
  assert.equal(logged.status, 0, logged.stderr);
  const rows = readEvents(cwd).filter((one) => one.k === "review.log");
  assert.equal(rows.at(-1).by, "qa-lead", "账本记的是记账的人");
});

// 一次给几段出清单（外部反馈 F26 后半）：先全查一遍，有一条不成立就一份都不出。
test("several segments can be handed out in one press, or none at all", () => {
  const cwd = workspace("review-batch");
  assert.equal(boot(cwd, "第一期").status, 0);
  addTask(cwd, "一", '看："a"');
  assert.equal(deliverTask(cwd, "T1", "写了一").status, 0);
  assert.equal(deed(cwd, "open", "--goal", "第二期").status, 0);
  addTask(cwd, "二", '看："b"');
  assert.equal(deliverTask(cwd, "T2", "写了二").status, 0);

  const both = deed(cwd, "review", "--segment", "S01.1,S02.1");
  assert.equal(both.status, 0, both.stderr);
  const briefs = readEvents(cwd).filter((one) => one.k === "review.brief");
  assert.deepEqual(briefs.map((one) => one.s + ":" + one.segment), ["S01:S01.1", "S02:S02.1"], "两份清单各自落在自己的档案上");

  // S01.1 已经在等结论：再给一批时整批不写，并说清是哪一段挡住了。
  const before = readEvents(cwd).length;
  const again = deed(cwd, "review", "--segment", "S01.1,S02.1");
  assert.equal(again.status, 1);
  assert.match(again.stdout + again.stderr, /S01\.1 · /u, "挡住的那一段点名");
  assert.equal(readEvents(cwd).length, before, "整批没有写：半批清单比没有清单更难收拾");

  // 结论与撤回不接受多段：它们只针对一份。
  const many = deed(cwd, "review", "--segment", "S01.1,S02.1", "--submit");
  assert.equal(many.status, 1);
  assert.match(many.stdout + many.stderr, /只对出清单成立/u);
});
