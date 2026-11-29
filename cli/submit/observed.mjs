// cli/submit/observed.mjs：--run 那一侧——同一条命令、同一份字节，上一次跑过的还算数。
//
// 它回答一个问题：这一次交付要记下哪一次的运行？三件事按顺序：先问账本里有没有同一份字节的
// 真跑（复用），再问这一份字节上这一次跑过的缓存（也算复用），最后才真跑。
// 真跑过的结果先落缓存：这一次就算被拒，下一次同一份字节不必再跑一遍。
import { workspaceFingerprint } from "../../lib/store.mjs";
import { cachedRun, runOnce, reusedRun, writeRunCache } from "./run.mjs";

export function observeRun({ root, past, command }) {
  const stamp = command === null ? null : workspaceFingerprint(root);
  // 名字说的是"上一次那次跑"，不是"账本里已有的条目"。
  const earlier = command === null ? null : (reusedRun(past, command, stamp) ?? cachedRun(command, stamp));
  const observed = command === null ? null : (earlier ?? runOnce(command));
  if (command !== null && earlier === null) writeRunCache(observed.fingerprint, observed);
  return { earlierRun: earlier, observed };
}
