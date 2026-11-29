import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { readEvents } from "../lib/store.mjs";
import { changedPaths } from "../lib/store.mjs";
import { deed } from "./support/cli.mjs";
import { byDay, byVerb, byVersion, readTraces } from "../cli/trace.mjs";
import { perCheck, readCheckHistory } from "../cli/debug/checks.mjs";

const rows = (cwd) =>
  fs
    .readdirSync(path.join(cwd, ".deed", "debug"))
    .filter((one) => one.endsWith(".jsonl"))
    .flatMap((one) => fs.readFileSync(path.join(cwd, ".deed", "debug", one), "utf8").trim().split("\n").filter(Boolean))
    .map((one) => JSON.parse(one));

// 一次调用一行：退出码、花了多久、用过哪些开关（只记名字，不记值）、程序打出的那一句话。
test("every call leaves one line, and a refusal leaves the reason on it", () => {
  const cwd = workspace("debug-trace");
  deed(cwd, "init", "--said", "开始");
  const ok = deed(cwd, "say", "一句话");
  assert.equal(ok.status, 0);
  const refused = deed(cwd, "submit", "--run", "echo secret-value");
  assert.equal(refused.status, 1);

  const lines = rows(cwd);
  const said = lines.find((one) => one.verb === "say");
  assert.equal(said.code, 0, "退出码 0：客观量，不带我的解释");
  assert.equal(typeof said.ms, "number");
  const failed = lines.find((one) => one.verb === "submit");
  assert.equal(failed.code, 1, "非零退出码：客观量");
  assert.match(failed.refusal.text, /还没有清单/u, "被拒的那一句跟着这一行走");
  assert.equal(failed.refusal.code, "said", "手写的拒绝有一个自己的码：不冒充重放那几类");
  assert.deepEqual(said.switches, [], "没有开关就空着");
  assert.ok(failed.switches.includes("--run"), "开关只记名字");
  const text = fs.readFileSync(path.join(cwd, ".deed", "debug", lines[0].at.slice(0, 7) + ".jsonl"), "utf8");
  assert.doesNotMatch(text, /secret-value/u, "开关的值不落盘：它可能是命令、是路径、是秘密");
});

// 账本只记发生过的事：统计是另一处，一条都不进账本，也不进方案快照。
// 重放说「这不行」也是拒绝：它没写账本，该和手写的拒绝一样进观测，并且带一个码。
// 少了这一步，只有 fail() 被数到，重放那道闸等于隐形——上一轮 DESIGN 图上第 5 条漏点就是这个。
test("a refusal from the replay is counted too, and it carries a code", () => {
  const cwd = workspace("trace-replay-refusal");
  deed(cwd, "init", "--said", "开始", "--exempt", "docs/**");
  // 往账本里塞一条重放不认的行（模拟越权写/坏行）：条目落在一个没声明过的段上。
  const dir = path.join(cwd, ".deed", "log");
  const name = fs.readdirSync(dir).filter((one) => one.endsWith(".jsonl"))[0];
  const line = JSON.stringify({ k: "task.add", id: "T1", title: "x", criteria: "y", segment: "S09.9", at: new Date().toISOString(), v: 40 });
  fs.appendFileSync(path.join(dir, name), line + "\n", "utf8");

  const run = deed(cwd, "state");
  assert.equal(run.status, 1, "重放读不动：命令失败");
  assert.match(run.stderr, /没有段 S09\.9/u, "话还是那句给人读的话");

  const last = rows(cwd).at(-1);
  assert.equal(last.verb, "state");
  assert.equal(last.code, 1);
  assert.equal(last.refusal.code, "not-here", "码说清是哪一类：账本里没有那一样");
  assert.match(last.refusal.text, /没有段 S09\.9/u);
});

test("the trace is not the ledger, and not part of the workspace", () => {
  const cwd = workspace("debug-separate");
  deed(cwd, "init", "--said", "开始");
  const before = readEvents(cwd).length;
  deed(cwd, "say", "一句话");
  deed(cwd, "bogus");
  assert.equal(readEvents(cwd).length, before + 1, "只有 say 进账本；被拒的 bogus 一个字不进");
  assert.ok(rows(cwd).length >= 3, "被拒的调用在统计里");
  assert.equal(changedPaths(cwd).changed.includes(".deed/debug"), false, "统计不脏工作区");
});

// 报告回答三个问题：从没敲过的、敲了就失败的、没人用过的开关。
test("the report prints the measured quantities without interpreting them", () => {
  const cwd = workspace("debug-report");
  deed(cwd, "init", "--said", "开始");
  deed(cwd, "say", "一句话");
  deed(cwd, "submit"); // 拒一次
  const out = deed(cwd, "debug", "--days", "7");
  assert.equal(out.status, 0);
  assert.match(out.stdout, /观察 · 最近 7 天/u);
  assert.match(out.stdout, /窗口内一次都没出现过的动词/u);
  assert.match(out.stdout, /reply/u, "窗口里没出现的动词被列出");
  assert.match(out.stdout, /退出码/u);
  assert.match(out.stdout, /submit\s+\d+\s+1×1/u);
  assert.match(out.stdout, /窗口内一次都没出现过的开关/u);
  assert.doesNotMatch(out.stdout, /伪需求|缺陷|值得|提示设计|只当提示|别当结论/u, "报告不解释、不劝告、不下结论");

  const machine = JSON.parse(deed(cwd, "debug", "--json").stdout);
  assert.equal(machine.window.days, 30);
  assert.ok(Array.isArray(machine.verbs));
  assert.ok(machine.verbs.some((one) => one.verb === "say" && one.codes.some((c) => c.code === 0 && c.n === 1)));
  assert.ok(machine.absentVerbs.includes("reply"));
  assert.ok(machine.absentSwitches.some((one) => one.flag === "--run"));
  assert.equal(machine.window.calls, 4, "窗口里精确报出四次调用，不替人判断够不够");
});

// 统计只认窗口：窗口外的调用不算进去，也不让一个过时的数字冒充现在。
test("only the window counts", () => {
  const cwd = workspace("debug-window");
  deed(cwd, "init", "--said", "开始");
  const file = path.join(cwd, ".deed", "debug", "2020-01.jsonl");
  fs.writeFileSync(
    file,
    JSON.stringify({ at: "2020-01-01T00:00:00.000Z", verb: "old", ok: true, ms: 1, switches: [] }) + "\n",
    "utf8",
  );
  const one = readTraces(cwd, 30);
  assert.equal(one.some((row) => row.verb === "old"), false, "五年前的调用不在三十天窗口里");
  assert.equal(byVerb(readTraces(cwd, 4000)).some((row) => row.verb === "old"), true, "窗口放宽就看得见");
});

// 两条轴只从行上的客观量算（at / v / code）：它答的是「这条机制修过以后还出现吗」，
// 不是「总共发生了什么」。所以这里只校验分桶与计数，不校验任何解释。
test("the window can be read along two axes: by day and by build", () => {
  const rows = [
    { at: "2026-11-27T01:00:00.000Z", v: "0.34.0", code: 0, ms: 10 },
    { at: "2026-11-27T02:00:00.000Z", v: "0.34.0", code: 1, ms: 30, refusal: { code: "not-now", text: "不行" } },
    { at: "2026-11-28T01:00:00.000Z", v: "0.35.0", code: 0, ms: 20 },
  ];
  assert.deepEqual(
    byDay(rows).map((one) => [one.day, one.calls, one.fail]),
    [["2026-11-27", 2, 1], ["2026-11-28", 1, 0]],
    "按天：一天的调用与拒绝都在一行里",
  );
  assert.deepEqual(
    byVersion(rows).map((one) => [one.version, one.calls, one.fail]),
    [["0.34.0", 2, 1], ["0.35.0", 1, 0]],
    "按版本：同一个数字是一套代码",
  );
  assert.deepEqual(byDay([]), [], "空窗口不编一行出来");
});

// 体检的历史：每跑一次留一行逐条结论。没有这条线，「这条红了多久」「修过以后还红不红」只能靠回忆。
// 它不进账本（体检是我问过它一次），也不进 git。
test("every check run leaves one line of its own verdicts behind", () => {
  const cwd = workspace("check-history");
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
  assert.equal(deed(cwd, "check").status, 0);
  assert.equal(deed(cwd, "check").status, 0);
  const file = path.join(cwd, ".deed", "tmp", "checks.jsonl");
  const rows = fs.readFileSync(file, "utf8").trim().split("\n").map((one) => JSON.parse(one));
  assert.equal(rows.length, 2, "两次体检两行");
  assert.match(rows[0].at, /^\d{4}-\d{2}-\d{2}T/u, "带时间");
  assert.ok(Array.isArray(rows[0].rows) && rows[0].rows.length > 0, "逐条在，不是摘要");
  assert.ok(rows[0].rows.every((one) => one.id && one.verdict), "每条都带 id 与判定");
  assert.equal(typeof rows[0].passed, "number", "通过几条是数出来的");
});

// 体检历史只回答量：跑过几次、红过几次、最近一次红是什么时候。红了排前面。
test("a check that keeps going red shows up first in the history", () => {
  const cwd = workspace("check-red");
  assert.equal(deed(cwd, "init", "--said", "开始").status, 0);
  const file = path.join(cwd, ".deed", "tmp", "checks.jsonl");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const run = (at, verdict) => JSON.stringify({ at, v: "0.0.0", passed: 0, total: 1, rows: [{ id: "file-size", verdict }] });
  fs.writeFileSync(file, [
    run("2026-11-28T01:00:00.000Z", "fail"),
    run("2026-11-29T01:00:00.000Z", "pass"),
    run("2026-11-29T02:00:00.000Z", "fail"),
    JSON.stringify({ at: "2026-11-29T03:00:00.000Z", rows: [{ id: "trash", verdict: "pass" }] }),
  ].join("\n") + "\n",
  );
  const runs = readCheckHistory(cwd, 30);
  assert.equal(runs.length, 4);
  const rows = perCheck(runs);
  assert.equal(rows[0].id, "file-size", "红过的那条排前面");
  assert.equal(rows[0].red, 2, "两次红都数上");
  assert.equal(rows[0].seen, 3, "跑过三次");
  assert.equal(rows[0].lastRed, "2026-11-29T02:00:00.000Z", "最近一次红是哪一次");
  assert.equal(rows[1].id, "trash");
});
