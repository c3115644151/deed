// replay/verdict/results: 逐条判定齐不齐——pass 要每条都判过（沿用一个没动过的那一判也算），
// fail 要每条都判、被退回的那几条必须是 unmet。缺了就 noway：这份结论不成立。
import { MEANING } from "../../events/shape.mjs";
import { noway } from "../../facts/errors.mjs";
import { settledSince } from "../../facts/task.mjs";

export function checkResults({ session, ev, segment, meaning, inScope, sheet, results }) {
        // 按条判定说的是段：期审判的是这一期做成的样子，没有"每条标准"这回事。
        if (meaning >= MEANING.perItem && ev.verdict === "pass" && segment) {
          // 通过：每条都要有判定（或者沿用一个没动过的那一判）。
          const judged = new Set(results.map((one) => one.id));
          // 沿用的判定也算数：这一条自上次判定以来没动过，那一判还是对它下的。
          const bare = inScope
            .filter((one) => one.status !== "dropped" && one.status !== "deferred")
            // 只问卷子上那几条：清单外新加的条目是下一份的事。
            .filter((one) => sheet === null || sheet.has(one.id))
            .filter((one) => !judged.has(one.id))
            .filter((one) => settledSince(session, one) === null)
            .map((one) => one.id);
          if (bare.length > 0)
            noway(`pass 要每条都判过：${bare.join("、")} 还没有判定（--result T1=met 这样逐条写）`);
        }
        // 不合格：退回的那几条要点名，其余每条也要有判定——它们在这一判里是"过"。
        // 没有这份判定，下一次重审没有可沿用的东西，只能把整段重判一遍。
        if (meaning >= MEANING.resultsOnFail && ev.verdict === "fail" && segment) {
          const judged = new Map(results.map((one) => [one.id, one.verdict]));
          const bare = inScope
            // 只问卷子上那几条：清单外新加的条目是下一份的事。
            .filter((one) => sheet === null || sheet.has(one.id))
            .filter((one) => one.status !== "dropped" && one.status !== "deferred")
            .filter((one) => !judged.has(one.id))
            .filter((one) => settledSince(session, one) === null)
            .map((one) => one.id);
          if (bare.length > 0)
            noway(
              `不合格也要逐条给判定：${bare.join("、")} 还没有（--result T1=met --result T2=unmet 这样写；` +
                "这一判没退回的那些写 met，重判时它们就沿用，不必再判一遍）",
            );
          const missing = (ev.rework ?? []).filter((one) => judged.get(one) !== "unmet");
          if (missing.length > 0)
            noway(`退回的条目要判成 unmet：${missing.join("、")} 的判定不是 unmet`);
        }
}
