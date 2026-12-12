import test from "node:test";
import assert from "node:assert/strict";
import { workspace } from "./support/lib.mjs";
import { deed, addTask } from "./support/cli.mjs";

test("a coordinator reads one session and delegates tasks, not sessions", () => {
  const cwd = workspace("state-session");
  assert.equal(deed(cwd, "init").status, 0);
  assert.equal(deed(cwd, "open", "--goal", "一份档案").status, 0);
  assert.equal(addTask(cwd, "写 a", '看："a 在"').status, 0);
  assert.equal(addTask(cwd, "写 b", '看："b 在"').status, 0);
  const state = JSON.parse(deed(cwd, "state", "--session", "S01", "--json").stdout);
  assert.equal(state.session.id, "S01");
  assert.equal(state.session.tasks.todo, 2);
  assert.equal(deed(cwd, "state", "--session", "S99").status, 1, "没有这一档就拒绝");
  const roster = JSON.parse(deed(cwd, "delegate", "--json").stdout);
  assert.equal(roster.session, "S01");
  assert.deepEqual(roster.tasks.map((one) => one.id), ["T1", "T2"]);
  assert.match(deed(cwd, "delegate").stdout, /协调 · S01/u);
  const brief = deed(cwd, "delegate", "--task", "T1,T2", "--worker", "W1", "--prompt");
  assert.equal(brief.status, 0, brief.stderr);
  assert.match(brief.stdout, /worker · W1/u);
  assert.match(brief.stdout, /deed claim T1/u);
  assert.match(brief.stdout, /不要 deed open/u);
});