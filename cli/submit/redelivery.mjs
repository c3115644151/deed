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
  // 账本已经交过、清单这一句只是写得不一样（少个分号、换个说法）：清单落后于账本，
  // 按账本重画就是，不劝人撤回——撤回是一条别的路（取消勾选 + 理由），不是对齐的路。
  // 只有「这一行仍写着 交付：」的写法差异才是清单滞后；没有那句话、或带着 改到下一段／理由，
  // 是别的意图（换段、撤回），照旧交给原来那条判断去拒。
  if (item.claim) {
    ctx.said.push(
      item.id + " 在账本上已经交过" + (task.status === "accepted" ? "、也判过" : "") +
        "，清单这句与账本那一句不同：按账本重画（要真再交一版，先取消勾选并写一行 理由：）",
    );
    return true;
  }
  refuse(
    item.id + " 已经交付过" + (task.status === "accepted" ? "、也判过" : "") +
      "：要在这一条上再交一版，先把它取消勾选并写一行 理由：——撤回一条交付得说清为什么",
  );
  return true;
};
