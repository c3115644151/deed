// cli/submit/observed.mjs：--run 那一侧——同一条命令、同一份字节，上一次跑过的还算数。
//
// 它回答一个问题：这一次交付要记下哪一次的运行？三件事按顺序：先问账本里有没有同一份字节的
// 真跑（复用），再问这一份字节上这一次跑过的缓存（也算复用），最后才真跑。
// 真跑过的结果先落缓存：这一次就算被拒，下一次同一份字节不必再跑一遍。
import { workingTreeSha } from "../../lib/checkpoint.mjs";
import { cachedRun, runOnce, reusedRun, writeRunCache } from "./run.mjs";

export function observeRun({ root, past, command, expectExit = 0 }) {
  // 不用 --run 时一个字节都不用称：称一遍是十几次 git，而这条路上根本没有要复用、要比的东西。
  if (command === null) return { earlierRun: null, observed: null };
  const stamp = workingTreeSha(root);
  // 名字说的是"上一次那次跑"，不是"账本里已有的条目"。
  const earlier = reusedRun(past, command, stamp) ?? cachedRun(command, stamp);
  const found = earlier ?? runOnce(command, stamp);
  // 这一条要的是退出几：跟着结果一起走，回执与账本都不用再去猜。
  const observed = found ? { ...found, expectExit } : null;
  if (command !== null && earlier === null) writeRunCache(observed.fingerprint, observed);
  return { earlierRun: earlier, observed };
}
