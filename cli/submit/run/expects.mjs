// cli/submit/run/expects.mjs：「期望：<命令> => <要看到的话>」——真跑那条命令，看那句话在不在。
import { launchSync } from "../../../lib/proc.mjs";
import { ROOT, fail } from "../../session.mjs";
import { expectLines } from "../../submit-body.mjs";
import { cleanEnv } from "./summary.mjs";

export const runExpectations = (item) => {
  const list = expectLines(item.claim ?? "");
  const done = [];
  if (list.length > 5) fail(item.id + " 写了 " + list.length + " 条期望：一次交付最多核 5 条，多的写进下一次的交付记录");
  for (const one of list) {
    const r = launchSync(one.command, { shell: true, cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 24, env: cleanEnv() });
    const text = (r.stdout ?? "") + (r.stderr ?? "");
    if (text.includes(one.want)) {
      done.push({ command: one.command, want: one.want });
      continue;
    }
    // 空输出没法用「要看到什么」表达：那条命令本来就什么都不印（process.exit(0)）。
    // 第一次用的人会写「=> 无输出」，然后被拒，却不知道这不能表达。
    const shown = text.trim().split("\n").slice(0, 2).join(" / ").slice(0, 200);
    fail(
      item.id + " 的期望没跑出来：命令「" + one.command + "」要看到「" + one.want + "」，实际是「" + shown + "」" +
        (text.trim() === "" ? "。这条命令没有输出——「要看到什么」只能写它印出来的字，空输出无法表达：改为一条会打印内容的命令，或把这一条写成 看：" : ""),
    );
  }
  return done;
};