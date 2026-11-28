// cli/submit-body.mjs
// 清单上的字 → 账本上的行。这份文件只回答一个问题：一份已经解析好的清单，
// 对着那一刻的账本，该落下哪些事件；落不下去时，第一句拒绝是什么。
//
// 纯的：不读盘、不写盘、不印话。--run 与期望由 verb 真跑，量到的改动、字节数、
// 内容指纹与跑出来的数都当参数传进来；拒绝的话当返回值交出去，由 verb 去印。
//
// 拒绝在 verb 里是一个副作用（印一行、置退出码、抛出）。移到这里之后，它仍在
// 同一个位置停下：本地抛一个哨兵，planEvents 把它收成 refusals[0]。路线一样，
// 只是出口换成了返回值——所以校验的先后与报错的那句话一个字都没动。
//
// 每一类规则按「它回答的问题」分在 cli/submit/ 里，这里只按原来的先后调用它们：
// 目的与空清单 → 段的声明与领号 → 段内先后 → 逐条（新条目/这一条是谁/标准与依据/
// 放弃与拿回/交付/撤回与延后）→ 收尾三查。顺序就是账本上事件的顺序。

import { openBatch } from "./submit/prologue.mjs";
import { declareSections } from "./submit/numbers.mjs";
import { placeOrders } from "./submit/orders.mjs";
import { addNew } from "./submit/entries.mjs";
import { identify } from "./submit/subject.mjs";
import { revise } from "./submit/standards.mjs";
import { retreat } from "./submit/forfeit.mjs";
import { deliver } from "./submit/delivery.mjs";
import { retractOrDefer } from "./submit/withdrawal.mjs";
import { closeBatch } from "./submit/finish.mjs";
import { PlanRefused } from "./submit/refusal.mjs";

// 交付记录里那几行字怎么读，跟着 交付： 走：verb 先问它们，再把这批事实交给 planEvents。
export { numbersRefusal, expectLines } from "./submit/claims.mjs";

// 翻译本身。进：解析好的清单 + 那一刻的账本 + verb 量出来/跑出来的事实。
// 出：事件列表；中途被拒时抛 PlanRefused（由 planEvents 收成返回值）。
const build = (input) => {
  const ctx = openBatch(input);
  declareSections(ctx);
  placeOrders(ctx);
  for (const item of ctx.plan.items) {
    if (addNew(ctx, item)) continue;
    const task = identify(ctx, item);
    revise(ctx, item, task);
    if (retreat(ctx, item, task)) continue;
    if (deliver(ctx, item, task)) continue;
    retractOrDefer(ctx, item, task);
  }
  return closeBatch(ctx);
};

// 唯一的出口：清单 + 账本快照 进，{ events, refusals } 出。被拒时 events 是空表——
// 整批本来就一个字都不许落，verb 拿 refusals[0] 去 fail，先后与文案都是原来那一句。
export function planEvents(input) {
  try {
    return { events: build(input), refusals: [] };
  } catch (err) {
    if (err instanceof PlanRefused) return { events: [], refusals: [err.message] };
    throw err;
  }
}
