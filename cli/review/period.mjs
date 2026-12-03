// cli/review/period.mjs
// 期审的结论：整期一句话，不合格时点名段。段号得在这一期里——点错了名，
// 那一句结论就没有落点。
//
// 纯的：不读盘、不写盘、不印话。findings 与 rework 由 verb 读完开关交进来（那一步是 parse）。

import { decided, refuse } from "./refusal.mjs";

export const periodVerdict = ({ verdict, why, findings, rework, segments }) =>
  decided(() => {
    if (verdict !== "pass" && verdict !== "fail")
      refuse('期审的结论也只有两种：--verdict pass 或 --verdict fail；想留意见就写在 --finding "…" 里');
    if (verdict === "fail") {
      if (rework.length === 0) refuse("期审不合格要点名段号：--rework S02.7（那一段的前提不成立了）");
      if (!why) refuse('期审不合格要说清为什么：--why "一句话总结"');
      for (const id of rework)
        if (!segments.some((one) => one.id === id))
          refuse(id + " 不是这一期的段（期审点名的是段号）：" + segments.map((one) => one.id).join("、"));
    } else if (rework.length > 0) {
      refuse("--rework 只跟 --verdict fail 一起用");
    }
    return { findings, rework };
  });
