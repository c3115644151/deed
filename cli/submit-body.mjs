// cli/submit-body.mjs
// 清单上的字 → 账本上的行。这份文件只回答一个问题：一份已经解析好的清单，
// 对着那一刻的账本，该落下哪些事件；落不下去时，哪几条说不通。
//
// 纯的：不读盘、不写盘、不印话。--run 与期望由 verb 真跑，量到的改动、字节数、
// 内容指纹与跑出来的数都当参数传进来；拒绝的话当返回值交出去，由 verb 去印。
//
// 拒绝在 verb 里是一个副作用（印一行、置退出码、抛出）。移到这里之后，它仍在
// 同一个位置停下：本地抛一个哨兵，逐条那一段把它收进 problems。路线一样，
// 只是出口换成了返回值。
//
// 整批级的那几处（开头、段号、段内先后、收尾三查）仍然一遇到就整批停：它们说的是
// 「这份清单本身不成立」，后面的条目在这份清单上判什么都不可信。逐条的（新条目、
// 这一条是谁、标准与依据、放弃与拿回、交付、撤回与延后）一条一收，收齐一起交回去。
//
// 每一类规则按「它回答的问题」分在 cli/submit/ 里，这里只按原来的先后调用它们：
// 目的与空清单 → 段的声明与领号 → 段内先后 → 逐条（新条目/这一条是谁/标准与依据/
// 放弃与拿回/交付/撤回与延后）→ 收尾三查。顺序就是账本上事件的顺序。

import { openBatch } from "./submit/prologue.mjs";
import { declareSections } from "./submit/numbers.mjs";
import { addNew } from "./submit/entries.mjs";
import { identify } from "./submit/subject.mjs";
import { revise } from "./submit/standards.mjs";
import { retreat } from "./submit/forfeit.mjs";
import { deliver } from "./submit/delivery.mjs";
import { retractOrDefer } from "./submit/withdrawal.mjs";
import { closeBatch } from "./submit/finish.mjs";
import { PlanRefused, checkpoint, note, rewind, whereOf } from "./submit/refusal.mjs";
import { snap, rangeOf } from "./submit/checkpoint.mjs";
import { lastCheckpoint, parentOf, startOf } from "../core/facts/checkpoint.mjs";
import { diffStat } from "../lib/checkpoint.mjs";

// 一个还没有任何提交的仓库：起底是一棵空树（git 的固定对象，不必现算）。
const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";
import { ROOT } from "./session.mjs";

// 交付记录里那几行字怎么读，跟着 交付： 走：verb 先问它们，再把这批事实交给 planEvents。
export { numbersRefusal, expectLines, fileChecks } from "./submit/claims.mjs";

// 一条条目：把它该落的事件落进 ctx。说不通时抛 PlanRefused，由调用处回滚与记账。
const one = (ctx, item) => {
  if (addNew(ctx, item)) return true;
  const task = identify(ctx, item);
  revise(ctx, item, task);
  if (retreat(ctx, item, task)) return true;
  if (deliver(ctx, item, task)) return true;
  retractOrDefer(ctx, item, task);
  return false;
};

// 翻译本身。进：解析好的清单 + 那一刻的账本 + verb 量出来/跑出来的事实。
// 出：{ events, refusals }。有 refused 时 events 是空表——整批本来就一个字都不许落。
const build = (input) => {
  const ctx = openBatch(input);
  // 这一批记账之前，先给工作区拍一棵：新条目从这里接上起点，勾上的那条在这里落下终点。
  // 拍不出来就没有范围可说，整批在这里停住（见 cli/submit/checkpoint.mjs）。
  ctx.snap = snap(ROOT, ctx.one, "deed submit", input.project ?? null);
  ctx.rangeOf = (task) => rangeOf(ROOT, task, ctx.snap.sha);
  // 条目开工那一刻就已经脏的文件：基线那次检查点与它父之间的差。只量一次就记住。
  const preDirty = new Map();
  ctx.preDirtyOf = (task) => {
    if (!preDirty.has(task.id)) {
      const base = startOf(task);
      const parent = parentOf(task);
      preDirty.set(task.id, base && parent && base !== parent ? (diffStat(ROOT, parent, base)?.paths ?? []) : []);
    }
    return preDirty.get(task.id);
  };
  // 新条目的起点：上一个检查点；一条都还没有时用这一批起底的那一棵（§17.1）。
  ctx.startOfNew = lastCheckpoint(ctx.one) ?? ctx.snap.parent ?? EMPTY_TREE;
  declareSections(ctx);
  for (const item of ctx.plan.items) {
    const mark = checkpoint(ctx);
    try {
      one(ctx, item);
    } catch (err) {
      if (!(err instanceof PlanRefused)) throw err;
      rewind(ctx, mark);
      note(ctx, whereOf(item), err.message);
    }
  }
  // 有一处说不通，收尾那三查就不必再说了：整批本来就不落，先让人把这几处改完。
  if (ctx.problems.length > 0) return { events: [], refusals: ctx.problems, said: [] };
  try {
    // said：落得下去、但值得说一句的那些（清单落后于账本之类），记账之后由 verb 印。
    return { events: closeBatch(ctx), refusals: [], said: ctx.said };
  } catch (err) {
    if (err instanceof PlanRefused) return { events: [], refusals: [{ where: null, why: err.message }], said: [] };
    throw err;
  }
};

// 唯一的出口：清单 + 账本快照 进，{ events, refusals } 出。
// 整批级的拒绝（清单开头、段号、段内先后）在 build 里直接抛，在这里收成一条没有位置的拒绝。
export function planEvents(input) {
  try {
    return build(input);
  } catch (err) {
    if (err instanceof PlanRefused) return { events: [], refusals: [{ where: null, why: err.message }], said: [] };
    throw err;
  }
}
