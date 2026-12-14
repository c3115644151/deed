import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { deed, addTask, freshPlan, planFile, writePlan } from "./support/cli.mjs";
import { readEvents } from "../lib/store.mjs";
import { fold } from "../core/fold.mjs";

const last = (cwd) => fold(readEvents(cwd)).sessions.at(-1);
const tasks = (cwd) => last(cwd).tasks;

test("one session, two workers: claim by task and only the owner can deliver", () => {
  const cwd = workspace("claim-one-session");
  assert.equal(deed(cwd, "init").status, 0);
  assert.equal(deed(cwd, "open", "--goal", "两条活并行").status, 0);
  assert.equal(addTask(cwd, "写 a", '看："a 在"').status, 0);
  assert.equal(addTask(cwd, "写 b", '看："b 在"').status, 0);
  const [a, b] = tasks(cwd);
  assert.equal(a.id, "T1");
  assert.equal(b.id, "T2");

  const claimed = deed(cwd, "claim", "T1", "--worker", "W1", "--paths", "a.txt");
  assert.equal(claimed.status, 0, claimed.stderr);
  assert.deepEqual(last(cwd).tasks.find((one) => one.id === "T1").claim.paths, ["a.txt"]);
  assert.equal(deed(cwd, "claim", "T2", "--worker", "W2", "--paths", "b.txt").status, 0);
  const waiting = JSON.parse(deed(cwd, "state", "--json").stdout);
  assert.equal(waiting.next.who, "worker");

  const other = deed(cwd, "claim", "T1", "--worker", "W2", "--paths", "a.txt");
  assert.equal(other.status, 1);

  fs.writeFileSync(path.join(cwd, "a.txt"), "a\n");
  const wrong = deed(cwd, "deliver", "T1", "--worker", "W2", "--claim", "写完了");
  assert.equal(wrong.status, 1);
  const out = deed(cwd, "deliver", "T1", "--worker", "W1", "--claim", "写完了");
  assert.equal(out.status, 0, out.stderr);
  const done = last(cwd).tasks.find((one) => one.id === "T1");
  assert.equal(done.status, "done");
  assert.equal(done.owner, "W1");
  assert.equal(done.claim, null);
});

test("claims with overlapping paths are refused; release frees the task", () => {
  const cwd = workspace("claim-overlap");
  assert.equal(deed(cwd, "init").status, 0);
  assert.equal(deed(cwd, "open", "--goal", "两条活不能撞路径").status, 0);
  assert.equal(addTask(cwd, "写 a", '看："a 在"').status, 0);
  assert.equal(addTask(cwd, "写 b", '看："b 在"').status, 0);
  assert.equal(deed(cwd, "claim", "T1", "--worker", "W1", "--paths", "src").status, 0);
  const clash = deed(cwd, "claim", "T2", "--worker", "W2", "--paths", "src/b.mjs");
  assert.equal(clash.status, 1);
  assert.match(clash.stderr, /交叠/u);
  const released = deed(cwd, "release", "T1", "--worker", "W1", "--why", "先让别人做");
  assert.equal(released.status, 0, released.stderr);
  assert.equal(last(cwd).tasks.find((one) => one.id === "T1").claim, null);
  assert.equal(deed(cwd, "claim", "T2", "--worker", "W2", "--paths", "src/b.mjs").status, 0);
});

test("a delivery that touches a path outside the claim is refused", () => {
  const cwd = workspace("claim-scope");
  assert.equal(deed(cwd, "init").status, 0);
  assert.equal(deed(cwd, "open", "--goal", "路径范围").status, 0);
  assert.equal(addTask(cwd, "写 a", '看："a 在"').status, 0);
  assert.equal(deed(cwd, "claim", "T1", "--worker", "W1", "--paths", "a.txt").status, 0);
  fs.writeFileSync(path.join(cwd, "b.txt"), "b\n");
  const out = deed(cwd, "deliver", "T1", "--worker", "W1", "--claim", "写完了");
  assert.equal(out.status, 1);
  assert.match(out.stderr, /b\.txt/u);
});
// 两个人同时在改：别人改好、还没记账的文件也会出现在我的 diff 里，但别人领着的路径不归我——
// 不记进我的交付，也不拦我。两边各交各的，谁都不被对方的活挂住。
test("two workers in one tree each deliver their own paths, and neither blocks the other", () => {
  const cwd = workspace("claim-order");
  assert.equal(deed(cwd, "init").status, 0);
  assert.equal(deed(cwd, "open", "--goal", "两个人一起改").status, 0);
  assert.equal(addTask(cwd, "写 a", '看："a 在"').status, 0);
  assert.equal(addTask(cwd, "写 b", '看："b 在"').status, 0);
  assert.equal(deed(cwd, "claim", "T1", "--worker", "W1", "--paths", "a.txt").status, 0);
  assert.equal(deed(cwd, "claim", "T2", "--worker", "W2", "--paths", "b.txt").status, 0);
  fs.writeFileSync(path.join(cwd, "a.txt"), "a\n");
  fs.writeFileSync(path.join(cwd, "b.txt"), "b\n");
  const early = deed(cwd, "deliver", "T1", "--worker", "W1", "--claim", "写了 a.txt");
  assert.equal(early.status, 0, early.stderr);
  assert.match(early.stdout, /a\.txt/u);
  assert.ok(!/b\.txt/u.test(early.stdout), "别人领着的路径不进我这条的交付");
  const other = deed(cwd, "deliver", "T2", "--worker", "W2", "--claim", "写了 b.txt");
  assert.equal(other.status, 0, other.stderr);
  assert.match(other.stdout, /b\.txt/u);
});

test("a task packet and a claim cannot cross into a queued segment", () => {
  const cwd = workspace("claim-queued-segment");
  assert.equal(deed(cwd, "init").status, 0);
  assert.equal(deed(cwd, "open", "--goal", "排队段不接活").status, 0);
  assert.equal(freshPlan(cwd).status, 0);
  writePlan(cwd, [
    "# 这一期要做成什么",
    "排队段不接活",
    "",
    "## 段",
    "- ? 写 a",
    '  标准：看："a 在"',
    "",
    "## 段",
    "- ? 写 b",
    '  标准：看："b 在"',
  ].join("\n") + "\n");
  assert.equal(deed(cwd, "submit").status, 0);
  const roster = JSON.parse(deed(cwd, "delegate", "--json").stdout);
  assert.equal(roster.segment, "S01.1");
  assert.deepEqual(roster.tasks.map((one) => one.id), ["T1"]);
  const queued = deed(cwd, "delegate", "--task", "T2", "--worker", "W2", "--prompt");
  assert.equal(queued.status, 1);
  assert.match(queued.stderr, /排队中|不能跨段/u);
  const claim = deed(cwd, "claim", "T2", "--worker", "W2", "--paths", "b.txt");
  assert.equal(claim.status, 1);
  assert.match(claim.stderr, /排队中|不能跨段/u);
});
