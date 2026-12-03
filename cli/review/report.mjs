// cli/review/report.mjs：结论落定后印给人看的那几句——通过、不通过、跳过，各一段。
//
// 只印话：记账与重画清单在 verb 里；这里不读盘、不写盘。

import { nextLine } from "../command.mjs";

export const printVerdict = (plan, after) => {
  if (plan.verdict === "pass") {
    console.log("审查通过 · " + plan.segment + " · 结论已落（段由活有没有着落自己关，§17.3）");
    console.log("  清单 " + plan.brief + " · 结论文件 " + plan.answer);
    for (const one of plan.gaveUp)
      console.log(
        "  被点名但已放弃 · " + one.id + " · " + (one.deferredWhy ?? "没写理由") +
          "（这条不合格没有交付可结清，结论落在它被放弃这件事上）",
      );
    for (const one of plan.findings) console.log("  补充 · " + one);
    nextLine(after);
    return;
  }
  if (plan.verdict === "fail") {
    console.log("审查不合格 · " + plan.segment + " · 退回 " + plan.rework.join("、"));
    console.log("  为什么 · " + plan.why);
    console.log("  清单 " + plan.brief + " · 结论文件 " + plan.answer);
    for (const one of plan.findings) console.log("  补充 · " + one);
    console.log("  被点名的条目回到未做；补完再交，deed review --segment " + plan.segment + " 另出清单再审");
    return;
  }
  console.log("审查跳过 · " + plan.segment + " · 这一次不判 · " + plan.why);
  console.log("  清单 " + plan.brief + " · 结论文件 " + plan.answer);
  console.log("  它不改任何任务状态，也不算在案 pass：这一段按它自己的活走");
};
