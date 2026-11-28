// test/support/lib.mjs：每个用例一个临时工作区。
// 落在系统的临时目录里；系统临时目录不可用就落 .tmp/test/（见 lib/tmp.mjs）。
import fs from "node:fs";
import path from "node:path";
import { scratchRoot } from "../../lib/tmp.mjs";

export function workspace(name) {
  const base = path.join(scratchRoot("test"), "deed-test-" + name + "-" + process.pid + "-" + Date.now());
  fs.mkdirSync(base, { recursive: true });
  return base;
}
