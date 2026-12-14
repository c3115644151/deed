// test-clean：把跑测试留下的临时工作区收掉。
//
// 每个用例一个工作区（test/support/lib.mjs）：一次全量跑下来几千个目录、几十兆字节，
// 而它们落在别的进程的扫描范围里——一次 state 能从 1.5 秒掉到 2.9 秒。
//
// 收的界线不是「老于多久」而是「这次跑之前就在」：跑之前收掉全部旧的，跑完再收一遍——
// 那时刚刚建的那批也已经跑完了，按「本轮开始的时刻」划界，正在跑的用例一个都碰不到。
import fs from "node:fs";
import path from "node:path";
import { scratchRoot } from "../lib/tmp.mjs";

// 建得比这个时刻早的才算遗留：正在跑的用例刚建出来的都在这条线以内。
// 再留一分钟的手：并发 8 时最后几个文件仍在跑，它们刚建的目录时间戳比「扫的时刻」小——
// 只按时刻划线就会把还在用的工作区删掉（实测：一个用例读自己的 .deed 时目录已经没了）。
const GRACE_MS = 60000;
const sweep = (dir, before) => {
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
    if (!Number.isFinite(stamp) || stamp >= before) continue;
    // 一小时内建出来的一律不动：那是这一轮正在用的，也可能是刚跑完、还没人再看的。
    if (Date.now() - stamp < GRACE_MS) continue;
    try {
      fs.rmSync(path.join(dir, entry.name), { recursive: true, force: true });
      removed += 1;
    } catch {
      // 删不掉就留着：它只是临时目录，下次再说。
    }
  }
  return removed;
};

export const sweepWorkspaces = (before = Date.now(), dirs = [scratchRoot("test")]) =>
  dirs.reduce((sum, dir) => sum + sweep(dir, before), 0);

if (import.meta.filename === process.argv[1]) {
  const before = Number(process.argv[2] ?? Date.now());
  console.log("收掉 " + sweepWorkspaces(before) + " 个临时工作区");
}