// 命令写条目也有「谁来做」那条规矩：被别人领走的条目，task done 不能替人交。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { readEvents } from "../lib/store.mjs";
import { fold } from "../core/fold.mjs";
import { deed, boot } from "./support/cli.mjs";

test("a claimed task cannot be delivered by someone else from the command line", () => {
  const cwd = workspace("task-claim");
  assert.equal(boot(cwd, "领了的活").status, 0);
  const added = deed(cwd, "task", "add", "一", "--criteria", '看："一"');
  assert.equal(added.status, 0, added.stderr);
  assert.equal(deed(cwd, "claim", "T1", "--worker", "W1", "--paths", "a.txt").status, 0);
  fs.writeFileSync(path.join(cwd, "a.txt"), "x\n");
  const wrong = deed(cwd, "task", "done", "T1", "--claim", "交一下", "--worker", "W2");
  assert.equal(wrong.status, 1, "别人领走的那一条不能替他交");
  assert.match(wrong.stderr, /W1/u);
  assert.equal(readEvents(cwd).filter((one) => one.k === "task.done").length, 0, "一个字都没写");
  const right = deed(cwd, "task", "done", "T1", "--claim", "交一下", "--worker", "W1");
  assert.equal(right.status, 0, right.stderr);
  assert.equal(fold(readEvents(cwd)).sessions[0].tasks[0].owner, "W1");
});