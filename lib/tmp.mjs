// lib/tmp.mjs：临时文件的唯一入口。谁要写临时件，都从这里拿目录。
// 三层规矩：
//   1. 只有一个根：.tmp/（整个目录可删，删掉不影响项目）。
//   2. 分两层：.tmp/<种类>/<时间-说明>/——种类是 run/test/review/shots/build/docs，说明是给人看的。
//   3. 不往外写：拿不到真的临时目录就落 .tmp/，绝不在仓库根目录或 undefined\temp 里凭空造路径。
import fs from "node:fs";
import path from "node:path";

export const ROOT = path.join(import.meta.dirname, "..");
export const TRASH = path.join(ROOT, ".tmp");

const KINDS = new Set(["run", "test", "review", "shots", "build", "docs"]);

// 时间戳 + 一句说明，说明里只留能吃进目录名的东西。
const stamp = (what) => {
  const at = new Date().toISOString().replace(/[-:T]/gu, "").slice(0, 14);
  const tail = String(what ?? "" ).replace(/[^\p{L}\p{N}-]+/gu, "-").replace(/^-+|-+$/gu, "").slice(0, 40);
  return at + (tail ? "-" + tail : "");
};

// 拿一个临时目录：tmpDir("test", "workspace") → .tmp/test/20261129061200-workspace
export function tmpDir(kind, what) {
  if (!KINDS.has(kind)) throw new Error("临时目录要有种类：" + [...KINDS].join("/") + "，收到 " + kind);
  const dir = path.join(TRASH, kind, stamp(what));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// 测试与脚本要一个「能写」的根：系统临时目录不可用时，退到垃圾箱里，
// 而不是退到仓库根目录（那会在项目里长出 undefined/ 这种目录）。
// 能用的系统临时目录：绝对路径、没有没展开的变量（%SystemDrive%\temp 这种是从别的进程继承来的死值），
// 也不是 Node 退回来的 undefined。
// 少了这一步，测试会把工作区建到 <仓库>\%SystemDrive%\temp——仓库根上于是长出一个目录，
// 而它看起来像"别人放进来的垃圾"，其实是我们自己算错了路径。
// Linux 上没有 TEMP，系统的那个变量叫 TMPDIR：只认前两个，就等于在别人的机器上
// 每次都退回 .tmp/——而那个目录没人建，第一条要写它的命令就 ENOENT（CI 上九条用例
// 一起红，本机一次也没红过，因为 Windows 有 TEMP）。
export function scratchRoot(kind = "test") {
  const sys = [process.env.TEMP, process.env.TMP, process.env.TMPDIR].find((one) => one && String(one).trim()) ?? "";
  const usable = sys && path.isAbsolute(sys) && !sys.includes("%") && !sys.startsWith("undefined");
  const dir = usable ? sys : path.join(TRASH, kind);
  // 拿一个「能写的根」，就得真的能写：调用方谁也不会记得替它建目录。
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
