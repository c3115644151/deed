import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { launchSync } from "../lib/proc.mjs";
import { workspace } from "./support/lib.mjs";
import { readEvents } from "../lib/store.mjs";
import { fold } from "../core/fold.mjs";
import { CLI, OFF, deed, addTask, deliverTask, setGoal, proof, briefs, startReview, answer , boot} from "./support/cli.mjs";


const due = (cwd, ...args) => {
  const run = launchSync(process.execPath, [CLI, "review", "--due", ...args], { cwd, encoding: "utf8", env: OFF });
  const line = String(run.stdout ?? "").trim().split("\n").pop();
  assert.equal(run.status, 0, "问一句该不该审不该拒：" + run.stderr);
  return JSON.parse(line);
};


// 原文可以由宿主交来：话仍是人说的，通道写着它怎么到的；同一个消息号只记一次。
test("a host can hand the raw turn in, and the same message is recorded once", () => {
  const cwd = workspace("say-from");
  boot(cwd, "开始");
  const first = deed(cwd, "say", "--from", "dsh:session-abc:m-1", "这一轮原话");
  assert.equal(first.status, 0, first.stderr);
  const row = readEvents(cwd).filter((one) => one.k === "turn").at(-1);
  assert.deepEqual([row.who, row.via, row.origin, row.mid], ["user", "hook", "dsh", "m-1"], "话是人说的，通道是钩子交来的");
  const again = deed(cwd, "say", "--from", "dsh:session-abc:m-1", "这一轮原话");
  assert.equal(again.status, 0);
  assert.match(again.stdout, /已经记过/, "同一个消息号不再记第二遍");
  assert.equal(readEvents(cwd).filter((one) => one.mid === "m-1").length, 1, "这个消息号只落了一条");
});


// 没有位置参数时读 stdin：引号、换行走 argv 会被拆坏。
test("a piped turn keeps its own quotes and line breaks", () => {
  const cwd = workspace("say-stdin");
  boot(cwd, "开始");
  const run = launchSync(process.execPath, [CLI, "say", "--from", "dsh:piped:m-9"], {
    cwd, encoding: "utf8", env: OFF, input: '第一行 "引号"\n第二行\n',
  });
  assert.equal(run.status, 0, run.stderr);
  const row = readEvents(cwd).filter((one) => one.k === "turn").at(-1);
  assert.equal(row.said, '第一行 "引号"\n第二行', "引号与换行一个字没少");
  assert.equal(row.mid, "m-9", "钩子交来的那一轮带着它自己的消息号");
  assert.match(deed(cwd, "state").stdout, /1 轮/, "这一轮记进了会话（开档不记轮次）");
});


// 「现在该谁审」：只读，回答清单在哪、交给哪个名字；清单已发出时报的是写结论那一步。
test("the due query says what needs a reviewer, and never asks the person", () => {
  const cwd = workspace("review-due");
  boot(cwd, "开始");
  fs.mkdirSync(path.join(cwd, "core"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "core", "a.mjs"), "x\n");
  setGoal(cwd, "把这一件事做成");
  assert.deepEqual(due(cwd), { kind: null }, "还没有交付：没有该审的东西");

  addTask(cwd, "写一处实现", "文件在");
  deliverTask(cwd, "T1", "写了 core/a.mjs", { file: "core/a.mjs" });
  const want = due(cwd);
  const shown = deed(cwd, "state").stdout;
  assert.match(shown, /审查 · S01\.1 可以出清单 · 不挡签收（deed review --segment S01\.1）/u, "状态里要看见审查还欠着，也要说清它不挡任何动作");
  assert.match(shown, /^  签收 可行$/mu, "签收那一行只说签收：审查做没做过不是它的条件");
  assert.equal(want.kind, "segment");
  assert.equal(want.segment, "S01.1");
  assert.equal(want.needs, "brief", "条目都交付了：要的是一份清单");
  assert.equal(want.hand, "r-s01-1", "这一段交给同一个名字");

  // 出清单只在面板上按：命令行连 --auto 也拒（钩子不再擅自出清单）。
  const refused = deed(cwd, "review", "--segment", "S01.1", "--auto");
  assert.equal(refused.status, 1);
  const wrote = startReview(cwd, "S01.1");
  assert.equal(wrote.status, 0, wrote.stdout + wrote.stderr);
  const handed = readEvents(cwd).filter((one) => one.k === "review.brief").at(-1);
  assert.equal(handed.segment, "S01.1", "记账的是这一段的那一份");
  const then = due(cwd);
  assert.equal(then.needs, "verdict", "清单已经交出去：这一步是写结论");
  assert.equal(then.hand, "r-s01-1", "复用的是同一个名字");
  assert.ok(fs.existsSync(path.join(cwd, then.brief)), "due 报的清单路径真的在盘上");
  assert.ok(fs.existsSync(path.join(cwd, then.guide)), "角色包也在盘上");
  assert.ok(fs.existsSync(path.join(cwd, then.answer)), "结论文件也在盘上：审查者改的是它");

  assert.equal(answer(cwd, "S01.1", { verdict: "通过", rows: [{ id: "T1", verdict: "met" }] }).status, 0);
  assert.deepEqual(due(cwd), { kind: null }, "审查通过之后在等人签收：那不是审查者的活");
});


// 审查没有门了：due 只说「这一段有可判的东西」，出不出清单由 agent 自己定。
test("a segment with something to judge is reported, and nobody is forced to review it", () => {
  const cwd = workspace("review-due-exempt");
  boot(cwd, "开始");
  setGoal(cwd, "把文档写完");
  addTask(cwd, "写文档", "读完能上手");
  deliverTask(cwd, "T1", "写完了", { file: "docs/a.md" });
  const one = due(cwd);
  assert.equal(one.segment, "S01.1", "有交付的段会被点名");
  assert.equal(one.kind, "segment", "它只是说「这有一段可以审」");
});


// 原文的另一半：我说的话也进账本。它不数轮次、不开会话，同一个消息号只记一次。
test("my own side of the conversation is raw text too, and it never counts as a round", () => {
  const cwd = workspace("reply-from");
  boot(cwd, "开始");
  const run = launchSync(process.execPath, [CLI, "reply", "--from", "dsh:session-abc:a-1"], {
    cwd, encoding: "utf8", env: OFF, input: '我这边的一句话，带 "引号"\n与换行\n',
  });
  assert.equal(run.status, 0, run.stderr);
  const row = readEvents(cwd).filter((one) => one.k === "reply").at(-1);
  assert.deepEqual([row.via, row.origin, row.mid], ["hook", "dsh", "a-1"], "通道写着它怎么到的");
  assert.equal(row.text, '我这边的一句话，带 "引号"\n与换行', "一个字节没少");
  assert.equal(readEvents(cwd).filter((one) => one.k === "turn").length, 0, "回复不记成轮次");
  const again = launchSync(process.execPath, [CLI, "reply", "--from", "dsh:session-abc:a-1"], {
    cwd, encoding: "utf8", env: OFF, input: "同一句",
  });
  assert.match(again.stdout, /已经记过/, "同一个消息号不再记第二遍");
  assert.match(deed(cwd, "state").stdout, /0 轮/, "开档与回复都不记轮次");
});


// 一句空的回复不是话：不许落成一条什么都没有的行。
test("an empty reply is refused instead of becoming a blank fact", () => {
  const cwd = workspace("reply-empty");
  boot(cwd, "开始");
  const run = launchSync(process.execPath, [CLI, "reply", "--from", "dsh:s:m"], { cwd, encoding: "utf8", env: OFF, input: "   \n" });
  assert.equal(run.status, 1, "空的那一句要被拒");
  assert.match(run.stdout + run.stderr, /这一句是空的/, "拒绝的话要说清怎么写");
  assert.equal(readEvents(cwd).filter((one) => one.k === "reply").length, 0, "账本上没有一条空话");
});