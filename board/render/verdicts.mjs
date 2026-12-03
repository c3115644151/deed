// verdicts: 一段被判成什么——这一段的结论卡；一期也一样，单独一张。
// 一页里这两种卡长得一样，区别只在「哪一段」与「哪一期」，所以放在一个文件里。
// 走过几份清单、判过几次的那段来路在 verdict-history.mjs。

import { countIn } from "../../core/policy/task.mjs";
import { periodReviewOf } from "../../core/policy/period.mjs";
import { reviewOf } from "../../core/policy/review/verdict.mjs";
import { reviewState } from "../../core/policy/review/state.mjs";
import { queuedSegments } from "../../core/policy/segment.mjs";
import { verdictStands } from "../../core/policy/review/stands.mjs";
import { STAMP, esc, when } from "./parts.mjs";
import { findingList } from "./findings.mjs";
import { verdictHistory } from "./verdict-history.mjs";

export function verdictCard(session, segment, config, zone) {
  const review = reviewOf(session, segment);
  const state = reviewState(config, session, segment);
  const count = countIn(session, segment);
  // 一段走过几份清单、被判过几次：屏上原来只剩最后那一帧，看不出这一段怎么走过来的。
  const sheets = session.briefs.filter((one) => (one.segment ?? null) === segment.id);
  const logs = session.reviews.filter((one) => one.scope === "segment" && one.segment === segment.id);
  // 「等前面」只指清单预排、还没轮到的那几段（policy/segment.mjs 的 queuedSegments）。
  const queued = queuedSegments(session).some((one) => one.id === segment.id);
  // 结论过期了（这一段又动过）说的是"要重审"——审查是可选工具，不说谁在等谁。
  const outgrown = segment.verdict === "pass" && !verdictStands(session, segment) && segment.closedAt === null;
  const word = queued
    ? "等前面"
    : outgrown
    ? "要重审"
    : review
      ? review.verdict === "pass" ? "审查通过" : "不合格"
      : segment.verdict === "exempt" ? "免审" : STAMP[state] ?? "要审";
  const kind = queued ? "quiet" : review ? (review.verdict === "pass" ? "pass" : "fail") : segment.verdict === "exempt" ? "quiet" : "grit";
  return (
    '<article class="vcard" id="' + esc(segment.id) + '" data-kind="' + kind + '">' +
    '<div class="vhead"><span class="vid">' + esc(segment.id) + "</span>" +
    '<span class="vword">' + esc(word) + "</span>" +
    '<span class="vmeta">' +
      (review ? esc(review.by) + " · " + when(review.at, zone)
        : segment.verdict === "exempt" ? "免审 · " + (segment.sealedWhy ? esc(segment.sealedWhy) : "当时没写理由")
        : "还没有结论") + "</span>" +
    '<span class="vcount">' + count.total + " 条 · " + (review ? "点了 " + review.findings.length + " 条" : "没有发现") + "</span>" +
    (logs.length > 1 || sheets.length > 1
      ? '<span class="vtrace">第 ' + sheets.length + " 份清单 · 判过 " + logs.length + " 次</span>"
      : "") +
    "</div>" +
    (review
      ? '<p class="vbrief"><span class="k">清单</span>' + esc(String(review.brief).split(/[\\/]/).pop()) +
        (review.rework && review.rework.length ? '　<span class="k">退回</span>' + esc(review.rework.join("、")) : "") + "</p>"
      : "") +
    (logs.length > 1 || sheets.length > 1 ? verdictHistory(logs, sheets, zone) : "") +
    (review && review.findings.length ? '<div class="fds">' + findingList(review.findings) + "</div>" : "") +
    "</article>"
  );
}

// 期审的结论回答的是这一期，它没有自己那一段卡片：单独摆一张。
export function periodVerdictCard(session, zone) {
  const period = session ? periodReviewOf(session) : null;
  return period
    ? '<article class="vcard" data-kind="' + (period.verdict === "pass" ? "pass" : "fail") + '">' +
      '<div class="vhead"><span class="vid">' + esc(session.id) + " 期审</span>" +
      '<span class="vword">' + (period.verdict === "pass" ? "放行" : "不合格") + "</span>" +
      '<span class="vmeta">' + esc(period.by) + " · " + when(period.at, zone) + "</span>" +
      '<span class="vcount">' + esc(String(period.brief).split(/[\\/]/).pop()) + "</span></div>" +
      (period.rework && period.rework.length ? '<p class="vbrief"><span class="k">退回</span>' + esc(period.rework.join("、")) + "</p>" : "") +
      (period.findings.length ? '<div class="fds">' + findingList(period.findings) + "</div>" : "") +
      "</article>"
    : "";
}
