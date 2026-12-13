import test from "node:test";
import assert from "node:assert/strict";
import { workspace } from "./support/lib.mjs";
import { readEvents } from "../lib/store.mjs";
import { fold } from "../core/fold.mjs";
import { showState } from "../cli/session/machine.mjs";
import { deed, boot, signHere, addTask, deliverTask } from "./support/cli.mjs";

const closed = (cwd) => fold(readEvents(cwd)).sessions;

test("a phase is a container: open puts it in work, signing it closes it", () => {
  const cwd = workspace("roadmap-flow");
  assert.equal(deed(cwd, "init").status, 0);
  assert.equal(deed(cwd, "roadmap", "--goal", "把项目做成").status, 0);
  assert.equal(deed(cwd, "phase", "add", "P1", "--title", "第一段").status, 0);
  assert.match(deed(cwd, "roadmap").stdout, /计划段 · P1 · 第一段 · 计划中/u);
  assert.match(deed(cwd, "state").stdout, /deed open --phase P1/u);
  assert.equal(deed(cwd, "phase", "change", "P1", "--title", "第一段改名").status, 1, "改计划段要写 --why");
  assert.equal(deed(cwd, "phase", "change", "P1", "--title", "第一段改名", "--why", "名字更清楚").status, 0);
  assert.match(deed(cwd, "roadmap").stdout, /计划段 · P1 · 第一段改名 · 计划中/u);
  assert.equal(deed(cwd, "phase", "start", "P1").status, 1, "计划段没有自己的开始命令");
  assert.equal(deed(cwd, "open", "--phase", "P1", "--goal", "这一期做出第一版").status, 0);
  assert.equal(closed(cwd)[0].phase, "P1", "期带着计划段坐标");
  assert.match(deed(cwd, "state").stdout, /计划段 · P1 · 第一段改名 · 进行中/u);
  addTask(cwd, "做第一版", "跑得通");
  deliverTask(cwd, "T1", "做了", { file: "a.txt" });
  const signed = signHere(cwd, "这一期我认了");
  assert.equal(signed.status, 0, signed.stderr);
  assert.equal(closed(cwd).length, 1, "有整体计划时，签收不再自动开空白下一期");
  assert.equal(deed(cwd, "phase", "done", "P1", "--evidence", "做完了").status, 1, "计划段没有第二层验收");
  const plan = JSON.parse(deed(cwd, "roadmap", "--json").stdout);
  assert.deepEqual(plan.phases.map((one) => one.status), ["done"], "期签收后计划段自己完成");
  assert.equal(plan.active, null);
  assert.equal(deed(cwd, "phase", "add", "P2", "--title", "第二段").status, 0);
  assert.equal(deed(cwd, "open", "--phase", "P2", "--goal", "第二期打磨").status, 0);
  assert.match(deed(cwd, "state").stdout, /计划段 · P2 · 第二段 · 进行中/u);
  assert.equal(JSON.parse(deed(cwd, "state", "--json").stdout).roadmap.active, "P2");
});

test("dependencies gate a phase, and one active phase at a time", () => {
  const cwd = workspace("roadmap-deps");
  deed(cwd, "init");
  deed(cwd, "roadmap", "--goal", "按顺序做");
  assert.equal(deed(cwd, "phase", "add", "P1", "--title", "一").status, 0);
  assert.equal(deed(cwd, "phase", "add", "P2", "--title", "二", "--depends-on", "P1").status, 0);
  assert.equal(deed(cwd, "open", "--phase", "P2", "--goal", "先做二").status, 1, "依赖 P1 没完成，P2 不能开期");
  assert.equal(deed(cwd, "phase", "add", "P1", "--title", "撞").status, 1, "计划段号不许撞");
  // 编号是一层，不是树：P1b 被拒，并说清两条替代路（外部反馈 F25）。
  const branch = deed(cwd, "phase", "add", "P1b", "--title", "运行时验证");
  assert.equal(branch.status, 1);
  assert.match(branch.stdout + branch.stderr, /编号是一层，分支不写进编号/u);
  assert.match(branch.stdout + branch.stderr, /dependsOn/u, "拒绝里给一条能走的路");
  assert.equal(deed(cwd, "open", "--phase", "P9", "--goal", "不存在").status, 1);
  assert.equal(deed(cwd, "open", "--phase", "P1", "--goal", "先做一").status, 0);
  addTask(cwd, "做一", "能跑");
  deliverTask(cwd, "T1", "做了", { file: "a.txt" });
  assert.equal(signHere(cwd, "一认了").status, 0);
  assert.equal(deed(cwd, "open", "--phase", "P2", "--goal", "再做二").status, 0);
  assert.equal(JSON.parse(deed(cwd, "roadmap", "--json").stdout).active, "P2");
});

test("a workspace without a roadmap behaves exactly as before", () => {
  const cwd = workspace("roadmap-old");
  boot(cwd, "开始");
  assert.doesNotMatch(deed(cwd, "state").stdout, /整体计划/u, "没有 roadmap 时不出现这一层");
  assert.equal(JSON.parse(deed(cwd, "state", "--json").stdout).roadmap, null);
  assert.equal(showState(fold(readEvents(cwd))).roadmap, null);
  assert.equal(deed(cwd, "open", "--phase", "P1").status, 1, "没有整体计划就不认 --phase");
  assert.equal(deed(cwd, "phase", "add", "P1", "--title", "一").status, 1, "没有整体计划就没有计划段");
});
