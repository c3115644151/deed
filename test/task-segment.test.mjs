// 命令写条目也要守「段」的规矩：还在接收交付的那一段接新活；那一段关了，新的活另起一段，
// 而不是悄悄落进已经关掉的那一段（那一落就改写了历史）。
import test from "node:test";
import assert from "node:assert/strict";
import { workspace } from "./support/lib.mjs";
import { readEvents } from "../lib/store.mjs";
import { fold } from "../core/fold.mjs";
import { deed, boot } from "./support/cli.mjs";

test("a new task lands in the taking segment, and a closed one opens the next", () => {
  const cwd = workspace("task-segment");
  assert.equal(boot(cwd, "段的规矩").status, 0);
  assert.equal(deed(cwd, "task", "add", "一", "--criteria", '看："一"').status, 0);
  const first = fold(readEvents(cwd)).sessions[0];
  assert.equal(first.tasks[0].segment, "S01.1", "第一条开第一段");
  // 段里唯一的活交掉，这一段自己关；再加一条，新的活另起一段。
  assert.equal(deed(cwd, "task", "done", "T1", "--claim", "交了这一条").status, 0);
  assert.equal(fold(readEvents(cwd)).sessions[0].segments[0].closedAt !== null, true);
  assert.equal(deed(cwd, "task", "add", "二", "--criteria", '看："二"').status, 0);
  const after = fold(readEvents(cwd)).sessions[0];
  const second = after.tasks.find((one) => one.title === "二");
  assert.notEqual(second.segment, "S01.1", "不加进已经关掉的那一段");
  assert.ok(after.segments.some((one) => one.id === second.segment && one.closedAt === null));
});