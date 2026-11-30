// cli/review/period-sheet.mjs
// 出期审清单：条件（各段都关了、还没判过、手上没有一份在判）都在 core/policy/gates 的
// periodReview 那一格。命令行与面板问的是同一张表、同一份 doc。
//
// 第 42 版之前这一步只在面板上按。第 43 版起与段审一致：agent 自己判断——
// 系统把这一步的代价说出来，拿不准时它去问人。这一层只交回 plan，写盘与记账在 verbs/review。
import { gatesOf } from "../../core/policy/gates.mjs";
import { decided, refuse } from "./refusal.mjs";

export const periodSheetPlan = ({ doc }) =>
  decided(() => {
    const gate = gatesOf(doc, doc.config).periodReview;
    if (!gate.open) refuse(gate.why);
    return { mode: "period-sheet" };
  });
