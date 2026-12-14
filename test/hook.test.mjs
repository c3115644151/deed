// 提交门：deed check --gate 与 deed hook（.git/hooks/pre-commit）。
//
// 门要证明两件事：没有红项时一声不吭（退出码 0）；有红项时退出码 1 且把红项印出来。
// 然后才是 hook 那一段：装、看、删，以及别人家的 pre-commit 不碰。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { launchSync } from "../lib/proc.mjs";
import { workspace } from "./support/lib.mjs";
import { boot, deed } from "./support/cli.mjs";

const plain = (cwd, ...args) => launchSync("git", args, { cwd, encoding: "utf8" });

test("the gate is quiet when green and exits 1 with the red items when not", () => {
  const cwd = workspace("gate-green-red");
  assert.equal(boot(cwd, "提交门").status, 0);
  const green = deed(cwd, "check", "--gate");
  assert.equal(green.status, 0, green.stderr);
  assert.equal(green.stdout.trim(), "", "通过时不印字：hook 每次提交都跑它");
  // 两份同形函数：duplicates 那条检查对任何工作区都成立（不需要声明成项目）。
  const body = "(x) => { let a = 1; let b = 2; let c = 3; let d = 4; let e = 5; let g = 6; let h = 7; let i = 8; let j = 9; let k = 10; let l = 11; let m = 12; return a + b + c + d + e + g + h + i + j + k + l + m + x; };\n";
  fs.writeFileSync(path.join(cwd, "a.mjs"), "export const f = " + body);
  fs.writeFileSync(path.join(cwd, "b.mjs"), "export const h = " + body);
  const red = deed(cwd, "check", "--gate");
  assert.equal(red.status, 1, "有红项就退出 1");
  assert.match(red.stdout, /同一条逻辑没有第二处/u, "把那一条红项印出来");
  assert.match(red.stdout, /体检拦住了这次提交/u);
  assert.match(red.stdout, /git commit --no-verify/u, "要说出怎么只放过这一次");
});

test("hook install writes a pre-commit that blocks a red commit", () => {
  const cwd = workspace("hook-install");
  assert.equal(boot(cwd, "门").status, 0);
  assert.match(deed(cwd, "hook").stdout, /没装/u);
  const installed = deed(cwd, "hook", "install");
  assert.equal(installed.status, 0, installed.stderr);
  const file = path.join(cwd, ".git", "hooks", "pre-commit");
  assert.match(fs.readFileSync(file, "utf8"), /deed\.mjs" check --gate/u);
  assert.match(fs.readFileSync(file, "utf8"), /# deed gate/u, "带自己的标记行：只认自己写的那一份");
  const body = "(x) => { let a = 1; let b = 2; let c = 3; let d = 4; let e = 5; let g = 6; let h = 7; let i = 8; let j = 9; let k = 10; let l = 11; let m = 12; return a + b + c + d + e + g + h + i + j + k + l + m + x; };\n";
  fs.writeFileSync(path.join(cwd, "a.mjs"), "export const f = " + body);
  fs.writeFileSync(path.join(cwd, "b.mjs"), "export const h = " + body);
  assert.equal(plain(cwd, "add", "a.mjs", "b.mjs").status, 0);
  const blocked = plain(cwd, "commit", "-m", "should be blocked");
  assert.notEqual(blocked.status, 0, "有红项的那次提交被挡住");
  assert.match(blocked.stdout + blocked.stderr, /体检拦住了这次提交/u);
  const skipped = plain(cwd, "commit", "-m", "bypass", "--no-verify");
  assert.equal(skipped.status, 0, skipped.stderr + skipped.stdout);
  const uninstalled = deed(cwd, "hook", "uninstall");
  assert.equal(uninstalled.status, 0);
  assert.equal(fs.existsSync(file), false, "删掉自己写的那一份");
});

test("hook install does not touch someone else's pre-commit unless forced", () => {
  const cwd = workspace("hook-foreign");
  assert.equal(boot(cwd, "别人的门").status, 0);
  const file = path.join(cwd, ".git", "hooks", "pre-commit");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const foreign = "#!/bin/sh\necho other hook\n";
  fs.writeFileSync(file, foreign);
  const refused = deed(cwd, "hook", "install");
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /--force/u);
  assert.equal(fs.readFileSync(file, "utf8"), foreign, "没加 --force 就一个字节不动");
  const forced = deed(cwd, "hook", "install", "--force", "--all");
  assert.equal(forced.status, 0, forced.stderr);
  assert.match(fs.readFileSync(file, "utf8"), /check --gate --all/u);
  assert.equal(fs.readFileSync(file + ".deed-bak", "utf8"), foreign, "旧的那份备着");
  const removed = deed(cwd, "hook", "uninstall");
  assert.equal(removed.status, 0, removed.stderr);
});