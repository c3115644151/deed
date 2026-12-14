// cli/submit/run/cache.mjs：同一份字节上跑过的同一条命令，跑过的结果记在 .deed/tmp 里。
import fs from "node:fs";
import path from "node:path";

import { ROOT } from "../../session.mjs";

// 同一份字节上跑过的同一条命令，不必再跑：那次的结果连同它站的那一版指纹都在账本里。
// 认它的只有一条——指纹一样。变了就照旧真跑，绝不拿旧数冒充新的。
export const runCachePath = () => path.join(ROOT, ".deed", "tmp", "runs.json");
export const readRunCache = () => {
  try {
    return JSON.parse(fs.readFileSync(runCachePath(), "utf8"));
  } catch {
    return {};
  }
};
export const writeRunCache = (fingerprint, entry) => {
  try {
    fs.mkdirSync(path.dirname(runCachePath()), { recursive: true });
    const all = readRunCache();
    all[fingerprint] = entry;
    fs.writeFileSync(runCachePath(), JSON.stringify(all, null, 1) + "\n", "utf8");
  } catch {
    // 缓存写不进去不影响记账：它省的只是时间，不是事实。
  }
};
export const cachedRun = (command, fingerprint) => {
  const one = readRunCache()[fingerprint];
  if (!one || one.command !== command) return null;
  return one;
};