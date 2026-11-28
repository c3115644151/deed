// cli/submit/gate.mjs：--run 的命令自己报了红，就别记账——红了不能记成交，这是清单的门。
import { fail } from "../session.mjs";

export function runGate(observed) {
if (!observed) return;
  if (observed.exit !== 0)
    fail("--run 的命令没有跑通（退出 " + observed.exit + "）：这份东西不成立，先别记账" +
      (observed.tail ? "；最后几行：" + observed.tail : ""));
  if (observed.fail !== null && observed.fail !== 0)
    fail("--run 的命令报了 " + observed.fail + " 条失败（" + observed.pass + "/" + observed.tests + " 通过）：红了不能记成交付");

}
