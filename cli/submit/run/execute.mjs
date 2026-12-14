// cli/submit/run/execute.mjs：真跑一次，并把「跑的是哪一棵树的哪一刻」一起记下来。
import { workingTreeSha } from "../../../lib/checkpoint.mjs";
import { launchSync } from "../../../lib/proc.mjs";
import { ROOT } from "../../session.mjs";
import { cleanEnv, summary } from "./summary.mjs";

// 跑之前取的那一棵树的 sha 由调用方交进来（observeRun 已经称过一次）：
// 同一份字节在一批里被称两遍，就是几十次多余的 git。没给时自己称一次，保持能单独调用。
export const runOnce = (command, known = null) => {
  // 跑之前取这一棵树的 sha：命令自己可能写工作区（测试会造临时文件），跑完之后
  // 那份字节已经不是"我要交的那份"了——记的是它跑之前站的那一版。
  const fingerprint = known ?? workingTreeSha(ROOT);
  const at = new Date().toISOString();
  const r = launchSync(command, { shell: true, cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 24, env: cleanEnv() });
  const text = (r.stdout ?? "") + (r.stderr ?? "");
  return { command, exit: r.status ?? -1, ...summary(text), fingerprint, at, tail: text.trim().split("\n").slice(-4).join(" / ") };
};