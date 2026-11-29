// cli/review/period-sheet.mjs
// 出期审清单只在面板上按：同段审，这条拒绝没有开关能绕过。
//
// 「期审到没到时候、手上那份还在不在」只在面板那一格问（core/policy/gates 的 periodReview）。
import { decided, refuse } from "./refusal.mjs";

export const periodSheetPlan = () =>
  decided(() =>
    refuse(
      "出期审清单这件事只在面板上按：审查必须经过你同意（agent 或系统都不擅自启动）——" +
        "打开 deed panel，等「开始审查」那个按钮亮起来按下去",
    ),
  );
