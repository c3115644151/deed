// cli/submit/redelivery.mjs
// 已经交付过的条目又勾上了，那是什么意思。这份文件只回答这一个问题：
// 是清单在重印事实（照旧跳过），还是有人在试"再交一版"（那要撤回旧的那条交付）。
import { refuse } from "./refusal.mjs";

export const alreadyDelivered = (ctx, item, task) => {
  const { one } = ctx;
  // 清单是重印的：勾着、交付那句话和账本里最后一条一模一样——那不是"再交一版"，
  // 是清单在重画事实，照旧跳过。
  const recorded = task.evidence.at(-1)?.claim ?? null;
  if (item.claim === recorded) return true;
  void one;
  refuse(
    item.id + " 已经交付过" + (task.status === "accepted" ? "、也判过" : "") +
      "：要在这一条上再交一版，先把它取消勾选并写一行 理由：——撤回一条交付得说清为什么",
  );
  return true;
};
