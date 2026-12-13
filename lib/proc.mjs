// proc: 起外部进程只有这一处。Windows 上不传 windowsHide 就每一条命令都闪一次黑窗——
// 跑一遍测试是几千条命令，屏幕上就是几千次窗口开合，CPU 也跟着被抢。
// 两个口子对应 Node 的两个函数；其余选项原样传下去，调用方不必记得加这个开关。
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";

const HIDDEN = { windowsHide: true };

// DEED_TRACE_PROC 指着一条路径时，每起一次外部进程就记一行（命令 + 参数 + 耗时）：
// 「这次敲命令到底等了谁」不该靠猜——它只在排查时打开，平时一个字节都不写。
export const launchSync = (command, args, options = {}) => {
  // DEED_NODE：适配器跑在宿主进程里（Electron），它的 execPath 不是 node。
  // 设了它，"用同一个 node 跑 deed 脚本"这句话在子进程里也成立——否则每一条 deed 命令
  // 又要靠 PATH 去猜一个 node，并且换一个版本。
  // 换的是「谁来跑」：node 换成 DEED_NODE 指的那个 node，参数一个都不动。
  // 不能把当前这个可执行文件塞回参数里——nvm 的 shim 换到 argv[0] 位置会被当成脚本来读，
  // `node.exe cli/deed.mjs` 于是变成「把 exe 当源码解析」，SyntaxError 里全是 MZ 头。
  // 用同一个 node 跑 deed 脚本这件事，本来就该是同一条命令换壳（node cli/deed.mjs → DEED_NODE cli/deed.mjs）。
  const [bin, rest] =
    command === process.execPath && process.env.DEED_NODE ? [process.env.DEED_NODE, args] : [command, args];
  const trace = process.env.DEED_TRACE_PROC;
  if (!trace) return spawnSync(bin, rest, { ...HIDDEN, ...options });
  const t = Date.now();
  const out = spawnSync(bin, rest, { ...HIDDEN, ...options });
  try {
    fs.appendFileSync(trace, [bin, ...rest].join(" ") + " · " + (Date.now() - t) + "ms · " + out.status + "\n");
  } catch {
    // 记不下来不影响这次调用本身。
  }
  return out;
};

export const launch = (command, args, options = {}) => spawn(command, args, { ...HIDDEN, ...options });
