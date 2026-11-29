// judgement: 一条任务的判定痕迹——最近一次被判成什么、谁判的、还算不算数。
// 结论按条记在 results 里，所以要从每份段审里把这条挑出来；屏上不该只看得见最后一帧。
// 判过之后这条又改过的，那句话说的是旧内容——照实标出来，不假装它还算数。

import { esc, when } from "./parts.mjs";
import { lastResultOf } from "../../core/facts/task.mjs";
import { settledSince } from "../../core/policy/review/settled-result.mjs";

// 「哪一条是最近一次判定」问事实层（facts/task.mjs 的 lastResultOf），
// 「它还算不算数」问判断层（policy/review/settled-result）：两问各有主人，页面不再自己扫一遍。
// 从前这里自己扫 reviews[].results、自己比 touchedAt，是第三份定义。
export function judgementOf(session, task) {
  const last = lastResultOf(session, task.id);
  if (!last) return null;
  return { verdict: last.verdict, note: last.note ?? "", at: last.at, by: last.by, voidedAt: last.voidedAt ?? null, outgrown: settledSince(session, task) === null };
}

// 「最近一次判定」那一行：作废的、之后又改过的，都要在字面上说清。
export function judgedParagraph(judged, zone) {
  return (
    judged
      ? '<p class="k">最近一次判定</p><p class="judged ' + (judged.verdict === "met" ? "ok" : "no") + '">' +
        esc(judged.verdict === "met" ? "达成" : judged.verdict === "unmet" ? "没达成" : judged.verdict) +
        " · " + esc(judged.by ?? "审查者") + " · " + when(judged.at, zone) +
        (judged.voidedAt ? "（那条结论作废了）" : judged.outgrown ? "（这条之后改过，判定说的是旧内容）" : "") +
        (judged.note ? " · " + esc(judged.note) : "") + "</p>"
      : ""
  );
}
