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

// 单文件跑（node --test test/x.mjs）没有外层清扫，所以这一层自己收：建过的工作区在进程退出时删掉。
// 全量跑由 test/support/run-suite.mjs 前后各扫一次，这里再收一遍只是重复确认，不会误伤别的进程——
// 登记表里只有这个进程自己建的目录。
const mine = new Set();
let armed = false;
const armOnce = () => {
  if (armed) return;
  armed = true;
  process.on("exit", () => {
    for (const dir of mine) fs.rmSync(dir, { recursive: true, force: true });
  });
};

// 每个用例一个工作区：目录名带 pid 与时间戳，交给一道兜底清理去删（.tmp/test-clean.mjs）。
export function workspace(name, { git = true } = {}) {
  const base = path.join(scratchRoot("test"), "deed-test-" + name + "-" + process.pid + "-" + Date.now());
  fs.mkdirSync(base, { recursive: true });
  armOnce();
  mine.add(base);
  if (git) {
    // 一次 git 办完：init 之后直接给这个仓库写 .git/config（身份与签名两条）。
    // 从前是四次 git——每个用例建一次工作区，两百个用例就是八百次启动，一次一百毫秒。
    // -c 给 init 的身份不会写进仓库，所以只能写文件；写的是这个仓库自己的 config，不外溢。
    quiet(base, ["init", "-q"]);
    const file = path.join(base, ".git", "config");
    try {
      fs.appendFileSync(
        file,
        "" +
          "[user]\n\temail = agent@local\n\tname = agent\n" +
          "[commit]\n\tgpgsign = false\n",
      );
    } catch {
      // 写不进去就让 git 自己去说：其余用例仍按当前环境跑。
    }
  }
  return base;
}


