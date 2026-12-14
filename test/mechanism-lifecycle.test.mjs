import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { deed, deedEnv, boot } from "./support/cli.mjs";

// 要一个真目录来试外部机制卡：建了就收，别让每跑一轮临时目录里多一个。
const made = [];
const tmpCard = (prefix) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  made.push(dir);
  return dir;
};
test.after(() => {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
});
test("a mechanism can be enabled and disabled through the ledger", () => {
  const cwd = workspace("mechanism-lifecycle");
  assert.equal(boot(cwd, "开始").status, 0);

  const list = deed(cwd, "mechanism");
  assert.equal(list.status, 0, list.stderr);
  assert.match(list.stdout, /review · experimental/);
  assert.match(list.stdout, /✓ review/);

  const off = deed(cwd, "mechanism", "disable", "review");
  assert.equal(off.status, 0, off.stderr);
  assert.match(deed(cwd, "mechanism").stdout, /— review/);

  const on = deed(cwd, "mechanism", "enable", "review");
  assert.equal(on.status, 0, on.stderr);
  assert.match(deed(cwd, "mechanism").stdout, /✓ review/);

  const graph = deed(cwd, "mechanism", "graph", "--json");
  assert.equal(graph.status, 0, graph.stderr);
  const parsed = JSON.parse(graph.stdout);
  assert.equal(parsed.nodes.length, 11);
  assert.ok(parsed.edges.some((one) => one.from === "session" && one.to === "plan"));
  assert.ok(parsed.order.indexOf("session") < parsed.order.indexOf("plan"));
  assert.match(deed(cwd, "mechanism", "graph").stdout, /plan ← session/);

  const migrated = deed(cwd, "mechanism", "migrate", "archive");
  assert.equal(migrated.status, 0, migrated.stderr);
  assert.match(migrated.stdout, /从 未记 到 1/);
  assert.match(deed(cwd, "mechanism", "migrate", "archive").stdout, /已经是第 1 版/);

  const uninstalled = deed(cwd, "mechanism", "uninstall", "archive");
  assert.equal(uninstalled.status, 0, uninstalled.stderr);
  assert.match(deed(cwd, "mechanism").stdout, /✗ archive/);
  assert.equal(deed(cwd, "mechanism", "uninstall", "review").status, 1, "启用的机制先停用才能卸");
  assert.equal(deed(cwd, "mechanism", "enable", "archive").status, 1, "未装的机制不能直接启用");
  assert.match(deed(cwd, "mechanism", "enable", "archive").stderr, /先安装/);
  assert.equal(deed(cwd, "mechanism", "install", "archive").status, 0);
  assert.match(deed(cwd, "mechanism").stdout, /— archive/);
  assert.equal(deed(cwd, "mechanism", "enable", "archive").status, 0);
  assert.match(deed(cwd, "mechanism").stdout, /✓ archive/);
});

test("a mechanism with an executor can be run from the command", () => {
  const cwd = workspace("mechanism-executor");
  assert.equal(boot(cwd, "开始").status, 0);
  const dir = tmpCard("deed-executor-");
  fs.writeFileSync(path.join(dir, "x-extra.json"), JSON.stringify({
    id: "x-extra",
    executor: { module: "runner.mjs", export: "decide" },
  }));
  fs.writeFileSync(path.join(dir, "runner.mjs"), "export const decide = ({ input }) => ({ ok: true, input });\n");
  const run = deedEnv({ DEED_MECHANISMS: dir }, cwd, "mechanism", "run", "x-extra", "--input", '{"n":1}');
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /"ok": true/);
  assert.match(run.stdout, /"n": 1/);
  const prompt = deed(cwd, "mechanism", "run", "prompt", "--input", '{"id":"interrupt","zone":"execute"}');
  assert.equal(prompt.status, 0, prompt.stderr);
  assert.match(prompt.stdout, /执行域/);
  const review = deed(cwd, "mechanism", "run", "review", "--input", '{"config":null}');
  assert.equal(review.status, 0, review.stderr);
  assert.match(review.stdout, /null/);
  const delivery = deed(cwd, "mechanism", "run", "delivery", "--input", '{"nowSha":"x","task":{}}');
  assert.equal(delivery.status, 0, delivery.stderr);
  assert.match(delivery.stdout, /"paths": \[\]/);
  const session = deed(cwd, "mechanism", "run", "session");
  assert.equal(session.status, 0, session.stderr);
  assert.match(session.stdout, /"id": "S01"/);
  const plan = deed(cwd, "mechanism", "run", "plan");
  assert.equal(plan.status, 0, plan.stderr);
  assert.match(plan.stdout, /这一期要做成什么/);
  const sign = deed(cwd, "mechanism", "run", "sign");
  assert.equal(sign.status, 0, sign.stderr);
  assert.match(sign.stdout, /"open": false/);
  assert.match(sign.stdout, /"blockers"/);
  const archive = deed(cwd, "mechanism", "run", "archive");
  assert.equal(archive.status, 0, archive.stderr);
  assert.match(archive.stdout, /S02/);
  const checks = deed(cwd, "mechanism", "run", "checks", "--input", '{"all":true}');
  assert.equal(checks.status, 0, checks.stderr);
  assert.match(checks.stdout, /"id": "workspace"/);
  const builtin = deed(cwd, "mechanism", "run", "panel");
  assert.equal(builtin.status, 1);
  assert.match(builtin.stderr, /没有执行器/);
});

test("archive opens the next session when it is enabled", () => {
  const cwd = workspace("mechanism-archive");
  assert.equal(boot(cwd, "开始").status, 0);
  assert.equal(deed(cwd, "mechanism", "enable", "archive").status, 0);
  const signed = deed(cwd, "sign", "--force", "--words", "这一版我认了", "--yes");
  assert.equal(signed.status, 0, signed.stderr);
  assert.match(signed.stdout, /已开下一期 S02/);
  const sessions = deed(cwd, "session");
  assert.match(sessions.stdout, /S02/);
});

test("disabling a flow mechanism reports what it takes and needs force", () => {
  const cwd = workspace("mechanism-impact");
  assert.equal(boot(cwd, "开始").status, 0);

  const blocked = deed(cwd, "mechanism", "disable", "session");
  assert.equal(blocked.status, 1);
  assert.match(blocked.stderr, /会带走/);
  assert.match(blocked.stderr, /plan/);

  const forced = deed(cwd, "mechanism", "disable", "session", "--force");
  assert.equal(forced.status, 0, forced.stderr);
  const after = deed(cwd, "mechanism").stdout;
  assert.match(after, /— session/);
  assert.match(after, /— plan/);
  assert.match(after, /— delivery/);
});
