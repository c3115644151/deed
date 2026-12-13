import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { workspace } from "./support/lib.mjs";
import { deed } from "./support/cli.mjs";

test("check routes a failed item to a governance entry", () => {
  const cwd = workspace("govern");
  assert.equal(deed(cwd, "init").status, 0);
  for (const dir of ["core", "app", "tests"]) fs.mkdirSync(path.join(cwd, dir), { recursive: true });
  fs.writeFileSync(path.join(cwd, "core", "a.mjs"), "export const a = 1;\n");
  fs.writeFileSync(path.join(cwd, "app", "b.mjs"), "export const b = 1;\n");
  fs.writeFileSync(path.join(cwd, "tests", "t.test.mjs"), "export const t = 1;\n");
  assert.equal(
    deed(cwd, "project", "--shape", "software", "--layers", "core=core:,app=app:core,tests=tests:core+app").status,
    0,
  );
  const diagnosis = deed(cwd, "check");
  assert.match(diagnosis.stdout, /债务|治理/u);
  assert.match(diagnosis.stdout, /出口：deed check --govern/u);

  // 治理入口不再是另一个动词：体检给出口，同一个命令带 --govern 看步骤、--start 才开一期。
  const listed = deed(cwd, "check", "--govern");
  assert.match(listed.stdout, /治理 · describe/u);
  assert.match(listed.stdout, /deed project --background/u);
  const one = deed(cwd, "check", "--govern", "describe");
  assert.match(one.stdout, /目标 ·/u);
  assert.match(one.stdout, /开始 · deed open --goal/u);
  assert.match(deed(cwd, "govern").stderr, /deed check --govern/u, "旧名字给出去处");

  const started = deed(cwd, "check", "--govern", "describe", "--start");
  assert.equal(started.status, 0, started.stderr);
  assert.match(deed(cwd, "state").stdout, /项目 · software/u);
  assert.match(deed(cwd, "state").stdout, /档案 S01/u);
});
