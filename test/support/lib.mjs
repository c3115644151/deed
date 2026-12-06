// test/support/lib.mjs：每个用例一个临时工作区。
// 落在系统的临时目录里；系统临时目录不可用就落 .tmp/test/（见 lib/tmp.mjs）。
//
// 建好就是一个 git 仓库：执行层靠检查点量范围，没有 git 的工作区在用不了的那一侧
// （那条也有一条用例专门验它：不是仓库时 deed 拒掉并说清）。
import fs from "node:fs";
import path from "node:path";
import { launchSync } from "../../lib/proc.mjs";
import { scratchRoot } from "../../lib/tmp.mjs";

const quiet = (cwd, args) => launchSync("git", args, { cwd, encoding: "utf8", timeout: 60000 });

export function workspace(name, { git = true } = {}) {
  const base = path.join(scratchRoot("test"), "deed-test-" + name + "-" + process.pid + "-" + Date.now());
  fs.mkdirSync(base, { recursive: true });
  if (git) {
    quiet(base, ["init", "-q"]);
    quiet(base, ["config", "user.email", "agent@local"]);
    quiet(base, ["config", "user.name", "agent"]);
    quiet(base, ["config", "commit.gpgsign", "false"]);
  }
  return base;
}
