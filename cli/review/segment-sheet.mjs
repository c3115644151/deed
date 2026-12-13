// cli/review/segment-sheet.mjs
// 出段清单：条件（有没有段可审、轮没轮到、要不要审、手上有没有一份在判）都在
// core/policy/gates 的 review 那一格，命令行与面板问的是同一张表、同一份 doc。
//
// 第 42 版之前这一步只在面板上按：审查必须经过人点头。现在 agent 自己判断——
// 系统把这一段的代价先说出来（几条会冻结、清单与角色包发给谁），拿不准时它去问人。
// 这一层只交回一份 plan：写盘与记账在 cli/verbs/review.mjs。
import { reviewGate } from "../../core/policy/gates/review.mjs";
import { decided, refuse } from "./refusal.mjs";

export const segmentSheetPlan = ({ doc, seg, session }) =>
  decided(() => {
    // 问的是**这一段所在那一期**的闸，不是「此刻聚焦的那一份」：一次给几段出清单时，
    // 拿焦点那一份的闸去判别的期，会把「它自己手上没有在判的清单」误判成关着。
    const gate = reviewGate(doc, session);
    if (!gate.open) refuse(gate.why);
    return { mode: "segment-sheet", segment: seg.id };
  });
