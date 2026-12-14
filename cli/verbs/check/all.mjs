// cli/verbs/check/all.mjs：全貌那一屏——13 条明细逐条印，不适用的照旧写「不适用」。
import { checkAll } from "../../../core/mechanisms/executors/checks.mjs";
import { MARK, unreadable } from "./shared.mjs";

export default ({ doc, tree, ledger, standing }) => {
  console.log(
    standing.declared
      ? "项目 · " + standing.shape + " · " + standing.passed + "/" + standing.total + " 条通过"
      : "项目 · 未声明（工作区模式：三种状态照常生效，项目级检查不适用）",
  );
  for (const one of checkAll(doc, tree, ledger))
    console.log("  " + MARK[one.verdict] + " " + one.title + " · " + one.detail + (one.verdict === "fail" ? "\n      修法：" + one.fix : ""));
  // 「停用 n 条」那一行原来只在不带 --all 时才有内容：走到这里 all 恒真，它从来没印过，拆开时照旧不印。
  if (!ledger.ok) {
    unreadable();
    return;
  }
  if (standing.missing.length > 0)
    console.log("\n未通过 " + standing.missing.length + " 条；它们不挡三种状态，只挡对应的项目级能力。");
};
