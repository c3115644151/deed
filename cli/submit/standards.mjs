// cli/submit/standards.mjs
// 标准和依据能不能改。这份文件只回答一个问题：清单上这一条写的标准与账本不一样时，
// 这一次能不能改、凭什么改；依据（出处）怎么补。
import { findStaleTasks } from "../../core/stale.mjs";
import { refuse } from "./refusal.mjs";

export const revise = (ctx, item, task) => {
  const { one, surface } = ctx;
  if (item.criteria && item.criteria !== task.criteria) {
    // 标准能改的只有一种情形：它已经与今天的命令面对不上（写的是删掉的动词或开关）。
    // 那时照它敲只会撞上「不认这个开关」，还不知道该怀疑标准本身——改成今天说得通的
    // 那句话，并写清为什么。其余时候标准仍不改：做法变了就新开一条，把旧的说不做。
    const gone = findStaleTasks([task], one.segments, surface).filter((one) => one.id === task.id);
    if (gone.length === 0)
      refuse(
        item.id +
          " 的标准和账本不一样，但它引用的命令与开关今天都还在：清单不改已经写下的标准；做法变了就新开一条，把旧的那条说清为什么不做",
      );
    if (!item.why)
      refuse(
        item.id + " 要改正标准（" + gone.map((one) => one.ref).join("、") + " 已经不在命令面上），但没有写一行 理由：——改一句话也得说清为什么",
      );
    ctx.specs.push({ k: "task.criteria", s: one.id, id: item.id, criteria: item.criteria, why: item.why });
  }
  // 依据是能补的：写清出处，落一条 task.context，不动标题/标准/状态。
  // 这正是"事后给老任务补上下文"的正路——不必伪造工作区改动，也不改写历史。
  const context = {};
  if (item.source !== undefined && item.source !== (task.source ?? null)) context.source = item.source;
  if (Object.keys(context).length > 0) ctx.specs.push({ k: "task.context", s: one.id, id: item.id, ...context });
};
