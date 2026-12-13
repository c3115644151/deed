// 验证「拒绝也是正确行为」的交付：命令本来就该退 3。
//
// 从前这种交付只能另造一条自己退 0 的探针，账本里多一条作废（外部反馈 F27/F28）。
// 现在 --run 可以带 --expect-exit：它说的是「这一条要的就是退出 3」，
// 不是「非零都算过」——退出 1 照样拒。
import test from "node:test";
import assert from "node:assert/strict";
import { fold } from "../core/fold.mjs";
import { readEvents } from "../lib/store.mjs";
import { workspace } from "./support/lib.mjs";
import { addTask, boot, deed, writeEntry } from "./support/cli.mjs";

const REFUSING = 'node -e "process.exit(3)"';

const fixture = () => {
  const cwd = workspace("expect-exit");
  assert.equal(boot(cwd, "拒绝分支也要能记账").status, 0);
  assert.equal(addTask(cwd, "拒绝时退 3", '期望：' + REFUSING + " => 退出 3").status, 0);
  const id = fold(readEvents(cwd)).sessions.at(-1).tasks.at(-1).id;
  writeEntry(cwd, id, { box: "x", claim: "跑了拒绝分支：命令退出 3，账本记的就是「要退 3」" });
  return { cwd, id };
};

test("a delivery may require a non-zero exit, and only that one", () => {
  const { cwd } = fixture();
  // 不带 --expect-exit：退出 3 仍是「红了」，账本一个字不多。
  const before = readEvents(cwd).length;
  const refused = deed(cwd, "submit", "--run", REFUSING);
  assert.equal(refused.status, 1, "非零退出照旧拒");
  assert.match(refused.stdout + refused.stderr, /退出 3/u);
  assert.equal(readEvents(cwd).length, before, "被拒的交付不记账");
  // 带上 --expect-exit 3：这一条要的就是 3，记账；run 里记着它。
  const ok = deed(cwd, "submit", "--run", REFUSING, "--expect-exit", "3");
  assert.equal(ok.status, 0, ok.stderr);
  const done = readEvents(cwd).find((one) => one.k === "task.done");
  assert.equal(done.run.exit, 3);
  assert.equal(done.run.expectExit, 3, "账本上读得出这是「按设计如此」，不是捡来的非零");
  assert.match(ok.stdout, /退出 3（预期）/u, "回执写「预期」，不写「通过」");
});

test("the number asked for is the only one that counts", () => {
  const { cwd } = fixture();
  // 要 4 却退 3：同样拒——--expect-exit 不是「非零都算过」。
  const wrong = deed(cwd, "submit", "--run", REFUSING, "--expect-exit", "4");
  assert.equal(wrong.status, 1);
  assert.match(wrong.stdout + wrong.stderr, /这一条要的是退出 4/u);
  // 写成非整数当场拒，不跑命令。
  const bad = deed(cwd, "submit", "--run", REFUSING, "--expect-exit", "abc");
  assert.equal(bad.status, 1);
  assert.match(bad.stdout + bad.stderr, /0–255 的整数/u);
  // 没有 --run 就谈不上要退出几。
  const alone = deed(cwd, "submit", "--expect-exit", "3");
  assert.equal(alone.status, 1);
  assert.match(alone.stdout + alone.stderr, /要跟着 --run 一起用/u);
});
