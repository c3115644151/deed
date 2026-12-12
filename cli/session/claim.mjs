// cli/session/claim.mjs：worker 身份与领取范围的两句入口。
// 身份不靠 agent 自述：进程里带 DEED_WORKER，或者命令上写 --worker；两者都有时必须一致。
import { normalizeScope } from "../../core/facts/claim.mjs";
import { fail } from "./report.mjs";
import { split } from "./look.mjs";

export const workerOf = (flags) => {
  const env = String(process.env.DEED_WORKER ?? "").trim();
  const said = String(flags.worker ?? "").trim();
  if (env && said && env !== said)
    fail("这一进程的 worker 是 " + env + "，命令上写的是 " + said + "：一个进程只替一个 worker 干活");
  const worker = said || env;
  if (!worker) fail('要领这条活，先说清是哪个 worker：设置 DEED_WORKER，或写 --worker W1');
  return worker;
};

export const pathsOf = (flags) => {
  const paths = split(flags.paths).map((one) => normalizeScope(one));
  if (paths.length === 0) fail("领取要写允许碰的路径：--paths \"core/a.mjs,test/a.test.mjs\"");
  for (const one of paths) {
    if (one === ".." || one.startsWith("../") || one.startsWith("/") || /^[A-Za-z]:\//u.test(one))
      fail("领取范围要写工作区里的相对路径：" + one);
  }
  return paths;
};
