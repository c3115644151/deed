// cli/submit/gate.mjs：--run 的命令自己报了红，就别记账——红了不能记成交，这是清单的门。
//
// 退出 0 是默认，不是唯一：验证「拒绝也是正确行为」的交付（错误路径、--verify 的失败分支），
// 命令本来就该退 3。那种交付从前只能另造一条自己退 0 的探针，账本里多一条作废。
// --expect-exit 3 说的是「这一条要的就是退出 3」，不是「随便非零都算过」。
import { fail } from "../session.mjs";

export function runGate(observed, expectExit = 0) {
  if (!observed) return;
  if (observed.exit !== expectExit)
    fail(
      "--run 的命令退出 " + observed.exit + "，这一条要的是退出 " + expectExit +
        (expectExit === 0 ? "：这份交付不成立，暂不记账" : "（--expect-exit " + expectExit + "）：两种数量不是一回事，先看清命令为什么退这个数") +
        (observed.tail ? "；最后几行：" + observed.tail : ""),
    );
  // 要的就是非零时，条数不再当门：那种命令印的是自己的诊断，不是测试总结。
  if (expectExit === 0 && observed.fail !== null && observed.fail !== 0)
    fail("--run 的命令报告 " + observed.fail + " 条失败（" + observed.pass + "/" + observed.tests + " 通过）：运行失败不能记为交付");
}
