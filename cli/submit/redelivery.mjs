// cli/submit/redelivery.mjs
// 已经交付过的条目又勾上了，那是什么意思。这份文件只回答这一个问题：
// 是清单在重印事实（照旧跳过），还是有人在试"再交一版"（那要看这一段冻没冻）。
import { onTheSheet } from "../../core/facts/sheet.mjs";
import { refuse } from "./refusal.mjs";

export const alreadyDelivered = (ctx, item, task) => {
  const { one } = ctx;
  // 清单是重印的：勾着、交付那句话和账本里最后一条一模一样——那不是"再交一版"，
  // 是清单在重画事实，照旧跳过。
  const recorded = task.evidence.at(-1)?.claim ?? null;
  if (item.claim === recorded) return true;
  const session = one;
  const home = session.segments.find((seg) => seg.id === task.segment);
  // 冻结管的是"手上那份清单里列的条目"（core/fold.mjs 的 onTheSheet）：
  // 审查者正在读的那些字节不能在他眼下换掉，别的条目照收。
  if (home && onTheSheet(session, task.segment, task.id))
    refuse(
      home.verdict === "pass"
        ? task.segment + " 审查通过了、等你判决：这一段先冻着，判过之后才收新的交付（判决在面板上按）"
        : task.segment + " 的清单已经发出去、还没人回答：这一段在审，不能交付（要改先把清单撤回：deed review --segment " + task.segment + ' --withdraw --why "…"）',
    );
  refuse(
    item.id + " 已经交付过" + (task.status === "accepted" ? "、也判过" : "") +
      "：要在这一条上再交一版，先把它取消勾选并写一行 理由：——撤回一条交付得说清为什么",
  );
  return true;
};
