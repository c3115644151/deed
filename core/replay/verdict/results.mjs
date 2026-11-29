// replay/verdict/results: 逐条判定齐不齐——这一问的答案在 policy/review/shape，这里只按版本决定问不问。
// 含义第 3 版起 pass 要每条都判过；第 35 版起不合格也要逐条给判定。更早的行按它们当时的写法读。
import { MEANING } from "../../events/shape.mjs";
import { noway } from "../../facts/errors.mjs";
import { resultsShape } from "../../policy/review/shape.mjs";

export function checkResults({ session, ev, segment, meaning, inScope, sheet, results }) {
  // 期审判的是这一期做成的样子，没有「每条标准」这回事。
  if (!segment) return;
  const gate =
    meaning >= MEANING.resultsOnFail
      ? { worth: true }
      : { worth: 1 && meaning >= MEANING.perItem && ev.verdict === "pass" };
  if (!gate.worth) return;
  const shaped = resultsShape({ session, verdict: ev.verdict, results, inScope, sheet, rework: ev.rework ?? [] });
  if (!shaped.ok) noway(shaped.why, shaped.code);
}
