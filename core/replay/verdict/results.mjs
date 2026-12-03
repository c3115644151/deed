// replay/verdict/results: 逐条判定齐不齐——这一问的答案在 policy/review/shape，这里只按版本决定问不问。
// 含义第 3 版起 pass 要每条都判过；第 35 版起不合格也要逐条给判定。更早的行按它们当时的写法读。
import { MEANING } from "../../events/shape.mjs";
import { noway } from "../../facts/errors.mjs";
import { resultsShape } from "../../policy/review/shape.mjs";

export function checkResults({ session, ev, segment, meaning, inScope, sheet, results, rework = null }) {
  // 整期结论（第 52 版以前的行）判的是这一期做成的样子，没有「每条标准」这回事。
  if (!segment) return;
  // 跳过不要求逐条判定。
  if (ev.verdict === "skip") return;
  const gate =
    meaning >= MEANING.resultsOnFail
      ? { worth: true }
      : { worth: meaning >= MEANING.perItem && ev.verdict === "pass" };
  if (!gate.worth) return;
  const shaped = resultsShape({ session, verdict: ev.verdict, results, inScope, sheet, rework });
  if (!shaped.ok) noway(shaped.why, shaped.code);
}
