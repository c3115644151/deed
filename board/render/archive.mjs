// archive: 以前的期怎么结束的——签收还是归档，各段最后落在哪一格。
// 只画已经不在手上的期；正在推进的那一期由三屏来讲。

import { statusOf } from "../../core/mechanisms/executors/session.mjs";
import { reviewOf } from "../../core/policy/review/verdict.mjs";
import { reviewState } from "../../core/policy/review/state.mjs";
import { STAMP, esc, when } from "./parts.mjs";

export function archiveBlock(doc, zone) {
  // 归档的那几份才进这一屏：签收只是不再活跃，聚焦着的那一份仍由三屏来讲。
  const shut = doc.sessions.filter((one) => statusOf(one) === "archived");
  if (!shut.length) return "";
  const rows = shut
    .map((session) => {
      const segments = session.segments
        .map((segment) => {
          const review = reviewOf(session, segment);
          const state = reviewState({}, session, segment);
          const word = segment.verdict === "pass" ? "判过" : segment.verdict === "exempt" ? "免审" : STAMP[state] ?? "要审";
          return '<span class="as">' + esc(segment.id) + " " + word + "</span>";
        })
        .join("");
      return (
        '<li class="arc"><span class="aid">' + esc(session.id) + "</span>" +
        '<span class="atitle">' + esc(session.name?.text ?? session.title ?? "") + "</span>" +
        '<span class="astate">' + (session.closeKind === "signed" ? (session.sign?.forced ? "强制签收" : "签收") : "归档") + "</span>" +
        '<span class="asegs">' + segments + "</span>" +
        '<span class="awhen">' + when(session.sign?.at ?? session.shelve?.at, zone) + "</span></li>"
      );
    })
    .join("");
  return '<section class="archive"><h3 class="colh">档案</h3><ul>' + rows + "</ul></section>";
}
