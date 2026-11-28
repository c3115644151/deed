// verdict-history: 这一段走过几份清单、判过几次——屏上原来只剩最后那一帧，
// 看不出这一段怎么走过来的。作废的那几次留着，但标出来。

import { esc, when } from "./parts.mjs";

export function verdictHistory(logs, sheets, zone) {
  return (
    '<details class="hist"><summary>走过 ' + logs.length + " 份结论" + (sheets.length ? "、出过 " + sheets.length + " 份清单" : "") +
      "</summary><ol>" +
      logs
        .map((one) => {
          const met = (one.results ?? []).filter((r) => r.verdict === "met").length;
          const unmet = (one.results ?? []).filter((r) => r.verdict === "unmet").length;
          const unknown = (one.results ?? []).filter((r) => r.verdict === "unknown").length;
          return (
            '<li class="' + (one.verdict === "pass" ? "ok" : "no") + (one.voidedAt ? " void" : "") + '">' +
            '<span class="hline"><span class="hat">' + when(one.at, zone) + "</span>" +
            '<span class="hv">' + (one.verdict === "pass" ? "通过" : "不合格") + "</span>" +
            '<span class="hb">' + esc(String(one.brief).split(/[\\/]/).pop()) + "</span>" +
            '<span class="hwho">' + esc(one.by ?? "") + "</span></span>" +
            '<span class="hn">' +
            (one.results && one.results.length
              ? "达成 " + met + " · 没过 " + unmet + (unknown ? " · 判不了 " + unknown : "")
              : one.rework && one.rework.length ? "点名 " + esc(one.rework.join("、")) : "没有逐条判定") +
            (one.voidedAt ? " · 作废" : "") + "</span></li>"
          );
        })
        .join("") +
      "</ol></details>"
  );
}
