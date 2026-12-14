// cli/submit/run.mjs：真跑一条命令，并把它的数读出来（--run 与「期望：」都走这里）。
// 它动的是真的工作区——这是 io 那一侧的东西，所以留在 cli 层，不进 core。
//
// 一问一模块（cli/submit/run/*.mjs）：读结果、真跑、缓存、复用、回执、两种核法各自一处。
// 这个文件只把名字交出去——import 的那一头不必知道它们现在住在哪，也不会因为挪动而改。
export { summary, cleanEnv } from "./run/summary.mjs";
export { runOnce } from "./run/execute.mjs";
export { runCachePath, readRunCache, writeRunCache, cachedRun } from "./run/cache.mjs";
export { reusedRun } from "./run/reuse.mjs";
export { sayRun } from "./run/say.mjs";
export { runFileChecks } from "./run/files.mjs";
export { runExpectations } from "./run/expects.mjs";