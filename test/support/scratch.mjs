// test/support/scratch.mjs：用例要一个真目录来试「外部卡」或「外部状态」，建了就收。
//
// 从前两处各写一份（mechanism 的 tmpDir、lifecycle 的 tmpCard）：抄第二遍的那天起，
// 「跑完留下一堆 deed-executor-*」这个毛病就得在两个地方各修一次。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const made = [];
let armed = false;

// 登记一次：进程退出时把这一进程建过的都删掉。只删自己建的，不扫别人的。
export const scratchDir = (prefix) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  made.push(dir);
  if (!armed) {
    armed = true;
    process.on("exit", () => {
      for (const one of made) fs.rmSync(one, { recursive: true, force: true });
    });
  }
  return dir;
};