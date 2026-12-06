// proc: 起外部进程只有这一处。Windows 上不传 windowsHide 就每一条命令都闪一次黑窗——
// 跑一遍测试是几千条命令，屏幕上就是几千次窗口开合，CPU 也跟着被抢。
// 两个口子对应 Node 的两个函数；其余选项原样传下去，调用方不必记得加这个开关。
import { spawn, spawnSync } from "node:child_process";

const HIDDEN = { windowsHide: true };

export const launchSync = (command, args, options = {}) => spawnSync(command, args, { ...HIDDEN, ...options });

export const launch = (command, args, options = {}) => spawn(command, args, { ...HIDDEN, ...options });
