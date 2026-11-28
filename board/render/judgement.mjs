// judgement: 一条任务的判定痕迹——最近一次被判成什么、谁判的、还算不算数。
// 结论按条记在 results 里，所以要从每份段审里把这条挑出来；屏上不该只看得见最后一帧。
// 判过之后这条又改过的，那句话说的是旧内容——照实标出来，不假装它还算数。

import { esc, when } from "./parts.mjs";

export function judgementOf(session, task) {
  const rows = [];
  for (const rv of session?.reviews ?? []) {
    if (rv.scope !== "segment") continue;
    for (const one of rv.results ?? []) {
      if (one.id !== task.id) continue;
      rows.push({ verdict: one.verdict, note: one.note ?? "", at: rv.at, by: rv.by, voidedAt: rv.voidedAt ?? null });
    }
  }
  const last = rows.at(-1);
  if (!last) return null;
  return { ...last, outgrown: Boolean(task.touchedAt && task.touchedAt > last.at) };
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
