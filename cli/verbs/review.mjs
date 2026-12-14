// cli/verbs/review.mjs
// 这个 verb 只做外壳：读盘、记账、印话，按 plan.mode 一步步执行。
// 「这一次该做什么、立不立得住」全在 cli/review/：route 分路，其余每个文件问一个问题。
//
// 对外行为：「--due 的一行 JSON、结论怎么落、账本事件形状」都在这里执行的五支里；
// 出清单走 lib/brief，结论从结论文件读回来再记账——命令面不再解析一串开关。
//
// 一个动作一个模块（cli/verbs/review/*.mjs）：这个文件只认 plan.mode 并分派。
// 段号怎么定位（一给了号就不靠焦点）、多段什么时候不被允许，只有一处：prepare.mjs。
import { parse, guard } from "../session.mjs";
import prepare from "./review/prepare.mjs";
import rebut from "./review/rebut.mjs";
import sheet from "./review/sheet.mjs";
import due from "./review/due.mjs";
import withdraw from "./review/withdraw.mjs";
import log from "./review/log.mjs";

// 每种 plan.mode 一个执行处。判断不在这些函数里：它们只做"读盘 / 记账 / 印话"。
const RUN = { rebut, "segment-sheet": sheet, due, withdraw, "segment-log": log };

export default function review(argv) {
  const { flags } = parse(argv, "review");
  guard(() => {
    const plans = prepare(flags);
    for (const { session, plan } of plans) RUN[plan.mode](plan, { flags, session });
  });
}
