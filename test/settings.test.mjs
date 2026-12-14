// settings：这一个工作区的开关——只读时印得出来，改一格时账本与镜像都动，
// 两格偏好各自有一处看得见的效果：team=solo 不派活，sign=agent 过闸后能签。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { readEvents } from "../lib/store.mjs";
import { deed, boot, addTask, deliverTask, setGoal } from "./support/cli.mjs";

const configFile = (cwd) => JSON.parse(fs.readFileSync(path.join(cwd, ".deed", "config.json"), "utf8"));
const changes = (cwd, key) => readEvents(cwd).filter((one) => one.k === "config.change" && one.key === key);

test("settings reads out every switch, defaults included, with a command to change it", () => {
  // 没接过 deed 的目录也要印得出来：默认值是答案，不是空屏。
  const bare = workspace("settings-bare");
  const plain = deed(bare, "settings");
  assert.equal(plain.status, 0, plain.stderr);
  assert.match(plain.stdout, /^  team · team · /mu, "没有设置时印的是默认值");
  assert.match(plain.stdout, /^  sign · user · /mu);

  const cwd = workspace("settings-show");
  const booted = boot(cwd, "把设置这一件事做成");
  assert.equal(booted.status, 0, booted.stderr);
  const out = deed(cwd, "settings");
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /^  team · team · /mu, "team 那一行：现在的值 + 改它会怎样");
  assert.match(out.stdout, /deed settings team team\|solo --why/u, "下一行是能照抄的命令");
  assert.match(out.stdout, /^  sign · user · /mu);
  assert.match(out.stdout, /deed settings sign user\|agent --why/u);
  assert.match(out.stdout, /^  board\.port · 7317 · /mu);
  assert.match(out.stdout, /^  gates\.commit · （空） · /mu);
  assert.match(out.stdout, /^  gates\.check · （空） · /mu);
  assert.match(out.stdout, /deed mechanism enable <id>/u, "机制开关指到它自己那条命令");
  assert.match(out.stdout, /^  ✓ sign · /mu, "机制按一行一条印，带当前启停");
});

test("team solo is written to the ledger and the mirror, and delegate stops handing work out", () => {
  const cwd = workspace("settings-team");
  const booted = boot(cwd, "这件事由一个人推进");
  assert.equal(booted.status, 0, booted.stderr);
  assert.equal(configFile(cwd).team, undefined, "init 不写 team 这一格：它第一次落下来是在 deed settings");
  const before = changes(cwd, "team").length;

  const run = deed(cwd, "settings", "team", "solo", "--why", "这个工作区就我一个执行者");
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /已改 · team · team → solo · 为什么：这个工作区就我一个执行者 · 账本与 \.deed\/config\.json 都写了/u);
  assert.match(run.stdout, /下一步看 deed state/u);

  const rows = changes(cwd, "team");
  assert.equal(rows.length, before + 1, "账本里多一条 config.change");
  const row = rows.at(-1);
  assert.deepEqual([row.s, row.from, row.to, row.why, row.by], [null, "team", "solo", "这个工作区就我一个执行者", "user"], "设置这一格记它自己那一行");
  assert.equal(configFile(cwd).team, "solo", "盘上那份照账本写");

  const handed = deed(cwd, "delegate");
  assert.equal(handed.status, 1, "单人推进时不再派活");
  assert.match(handed.stdout + handed.stderr, /单人推进/u);
  assert.match(handed.stdout + handed.stderr, /deed settings team team/u, "拒绝里给回头的路");

  const back = deed(cwd, "settings", "team", "team", "--why", "多一个人一起做");
  assert.equal(back.status, 0, back.stderr);
  assert.equal(configFile(cwd).team, "team");
});

test("a change without a reason, an unknown key, or an illegal value is refused before anything lands", () => {
  const cwd = workspace("settings-refuse");
  assert.equal(boot(cwd, "把拒绝这几句说清").status, 0);
  const before = readEvents(cwd).length;

  const noWhy = deed(cwd, "settings", "team", "solo");
  assert.equal(noWhy.status, 1);
  assert.match(noWhy.stdout + noWhy.stderr, /改设置要写清为什么：--why/u);

  const unknown = deed(cwd, "settings", "teams", "solo", "--why", "试试");
  assert.equal(unknown.status, 1);
  assert.match(unknown.stdout + unknown.stderr, /没有这个设置：teams/u);
  assert.match(unknown.stdout + unknown.stderr, /team、sign、board\.port、gates\.commit、gates\.check/u, "列出现在能改的键");
  assert.match(unknown.stdout + unknown.stderr, /例如：deed settings team solo/u, "再给一行例子");

  const wrongTeam = deed(cwd, "settings", "team", "both", "--why", "试试");
  assert.equal(wrongTeam.status, 1);
  assert.match(wrongTeam.stdout + wrongTeam.stderr, /team 只收 solo 或 team/u);

  const wrongPort = deed(cwd, "settings", "board.port", "70000", "--why", "试试");
  assert.equal(wrongPort.status, 1);
  assert.match(wrongPort.stdout + wrongPort.stderr, /board\.port 要写成 0–65535 的整数/u);

  assert.equal(readEvents(cwd).length, before, "被拒的几条一个字也没进账本");
  assert.equal(configFile(cwd).team, undefined, "被拒之后镜像也没动");
});

test("sign agent can sign through the gate; sign user still points at the panel", () => {
  const cwd = workspace("settings-sign-agent");
  const booted = boot(cwd, "这一期由 agent 过闸后签收");
  assert.equal(booted.status, 0, booted.stderr);
  assert.equal(configFile(cwd).sign, undefined, "init 不写 sign 这一格：没写过就按默认值读");

  const set = deed(cwd, "settings", "sign", "agent", "--why", "这一期签收走出命令面");
  assert.equal(set.status, 0, set.stderr);
  assert.equal(configFile(cwd).sign, "agent");
  assert.equal(changes(cwd, "sign").at(-1).to, "agent");

  // 闸还关着：一条都没交过。闸的话原样交回来，账本上没有签收。
  const early = deed(cwd, "sign", "--words", "这一期可以收了");
  assert.equal(early.status, 1, "闸关着就不签");
  // 这一句必须是「闸关着」而不是「由人自己做」：两者都返回 1，只看状态码会把身份读错放过去——
  // 全量并发时就是这样漏到后面去的。
  assert.match(early.stdout + early.stderr, /还没有交付过任何条目/u);
  assert.doesNotMatch(early.stdout + early.stderr, /签收由人自己做/u, "这一格读的是 agent，不是默认值");
  assert.equal(readEvents(cwd).filter((one) => one.k === "sign").length, 0);

  addTask(cwd, "写一处实现", "文件在");
  assert.equal(deliverTask(cwd, "T1", "写了 proof-T1.txt", { file: "proof-T1.txt" }).status, 0);
  assert.match(deed(cwd, "state").stdout, /签收 可行/u, "交付齐了，签收这一步才轮得到");

  const signed = deed(cwd, "sign", "--words", "这一期可以收了");
  // 失败时要把「这一格此刻读成什么」带出来：并发下复现才追得动。
  assert.equal(
    signed.status,
    0,
    signed.stderr + "\n[settings 读回 sign=] " + String(configFile(cwd).sign) + "\n[账本里最后一条 config.change] " + JSON.stringify(changes(cwd, "sign").at(-1)),
  );
  assert.match(signed.stdout, /已签收/u);
  const row = readEvents(cwd).filter((one) => one.k === "sign").at(-1);
  assert.deepEqual([row.by, row.via, row.forced], ["agent", "cmd", false], "不是人按的那一下，也不是强制签收");
  assert.equal(row.words, "这一期可以收了");
});

test("sign user keeps the refusal it always had", () => {
  const cwd = workspace("settings-sign-user");
  const booted = boot(cwd, "这一期由人签收");
  assert.equal(booted.status, 0, booted.stderr);
  addTask(cwd, "写一处实现", "文件在");
  assert.equal(deliverTask(cwd, "T1", "写了 proof-T1.txt", { file: "proof-T1.txt" }).status, 0);
  const refused = deed(cwd, "sign", "--words", "这一期可以收了");
  assert.equal(refused.status, 1);
  assert.match(refused.stdout + refused.stderr, /签收由人自己做/u);
  assert.equal(readEvents(cwd).filter((one) => one.k === "sign").length, 0);
});
