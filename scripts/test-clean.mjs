// test-clean：把跑测试留下的临时工作区收掉。
//
// 每个用例一个工作区（test/support/lib.mjs），文件连接：一次全量跑下来几千个目录，
// 几十兆字节，而且它们落在别的进程的扫描范围里——一次 state 能从 1.5 秒掉到 2.9 秒。
// 用例进程自己删不可靠（提前退出、被杀都轮不到收尾），所以放在进程外面收：
// 只收「名字里那个时间戳已经很久」的那些，正在跑的用例一个都碰不到。
import fs from "node:fs";
import path from "node:path";
import { scratchRoot } from "../lib/tmp.mjs";

// 十分钟之前建的才算遗留：一轮全量最长也就十分钟出头，正在用的工作区都在这条线以内。
const OLD_MS = 10 * 60 * 1000;

const sweep = (dir) => {
  let removed = 0;
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith("deed-test-")) continue;
    const stamp = Number(entry.name.split("-").at(-1));
    if (!Number.isFinite(stamp) || Date.now() - stamp < OLD_MS) continue;
    try {
      fs.rmSync(path.join(dir, entry.name), { recursive: true, force: true });
      removed += 1;
    } catch {
      // 删不掉就留着：它只是临时目录，下次再说。
    }
  }
  return removed;
};

export const sweepWorkspaces = (dirs = [scratchRoot("test")]) => dirs.reduce((sum, dir) => sum + sweep(dir), 0);

if (import.meta.filename === process.argv[1]) console.log("收掉 " + sweepWorkspaces() + " 个临时工作区");