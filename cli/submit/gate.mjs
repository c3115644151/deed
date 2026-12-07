// cli/submit/gate.mjs：--run 的命令自己报了红，就别记账——红了不能记成交，这是清单的门。
import { fail } from "../session.mjs";

export function runGate(observed) {
if (!observed) return;
  if (observed.exit !== 0)
    fail("--run 的命令未通过（退出 " + observed.exit + "）：这份交付不成立，暂不记账" +
      (observed.tail ? "；最后几行：" + observed.tail : ""));
  if (observed.fail !== null && observed.fail !== 0)
    fail("--run 的命令报告 " + observed.fail + " 条失败（" + observed.pass + "/" + observed.tests + " 通过）：运行失败不能记为交付");

}
