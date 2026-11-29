// segmentcard: 一段收了多少活、走到哪一步——条数、进度、审查结论、段里的条目。
// 一段自己的路径清单也从这里出（审查要说的就是「碰了哪几条」）。

import { awaitingVerdict } from "../../core/facts/review.mjs";
import { groupsOf } from "../../core/policy/session.mjs";
import { needsReview, reviewable } from "../../core/policy/review/gate.mjs";
import { reviewOf } from "../../core/policy/review/verdict.mjs";
import { reviewState } from "../../core/policy/review/state.mjs";
import { verdictStands } from "../../core/policy/review/stands.mjs";
import { takingSegment } from "../../core/policy/segment.mjs";
import { byOrder, countIn } from "../../core/policy/task.mjs";
import { STAMP, esc, tag, when } from "./parts.mjs";
import { findingList } from "./findings.mjs";
import { taskRow } from "./taskcard.mjs";

export function pathsOf(session, segment) {
  const files = session.tasks.filter((task) => task.segment === segment.id).flatMap((task) => [...(task.files ?? []), ...(task.changed ?? [])]);
  return [...new Set(files)].sort();
}

export function segmentBlock(session, segment, index, config, zone, anchors, gates = null) {
  const count = countIn(session, segment);
  const state = reviewState(config, session, segment);
  const review = reviewOf(session, segment);
  // 收活的那一段才叫"手上这一段"；清单排在后头的段在这儿是"等前面"。
  const take = takingSegment(session);
  const here = take?.id === segment.id;
  // 清单交出去了、还没人回答：这一段此刻"在判"——它既不是"要审"（已经发出去了），
  // 也不是"等判决"（判决要等结论）。屏上得说出这一格，不然人看着分不清谁在动。
  // 「在判」这一格只问一处：awaitingVerdict 看最后那一份清单。曾经在这里按「有任一份没回答」判，
  // 于是出一份新清单、回答它、旧的那份还挂着 null 的段会永远显示「在判」——修过又写回来过一次。
  const judging = awaitingVerdict(session, segment);
  const stamp =
    segment.closedAt === null && !here ? tag("quiet", "等前面") :
    judging && segment.closedAt === null ? tag("grit", "在判") :
    segment.verdict === "pass" && verdictStands(session, segment) ? tag("pass", "判过") :
    segment.verdict === "pass" ? tag("grit", "要重审") :
    segment.verdict === "exempt" ? tag("quiet", "免审") :
    segment.verdict === "rework" ? tag("fail", "打回") : tag(state === "pass" ? "quiet" : "grit", STAMP[state] ?? "要审");
  const tasks = byOrder(session.tasks.filter((task) => task.segment === segment.id));
  return (
    '<article class="seg' + (here ? " here" : "") + '" id="' + esc(segment.id) + '">' +
    '<div class="segbar">' +
    '<span class="sidx">' + String(index).padStart(2, "0") + "</span>" +
    '<span class="sid">' + esc(segment.id) + "</span>" +
    '<span class="scount">' + count.total + " 条 · 未做 " + count.todo + " · 已交付 " + (count.done + count.accepted) + "</span>" +
    '<span class="smeter2" title="' + (count.done + count.accepted) + " / " + count.total + '">' +
    '<span class="sfill" style="width:' + Math.round(((count.done + count.accepted) / Math.max(1, count.total)) * 100) + '%"></span></span>' +
    '<span class="swhen">' + when(segment.openedAt, zone) + (segment.closedAt ? " → " + when(segment.closedAt, zone) : "") + "</span>" +
    '<span class="stamp">' + stamp + "</span>" +
    "</div>" +
    // 「要审」和「要重审」是同一扇门：结论旧了也得有按钮，不然人只剩一句「要重审」，
    // agent 又被「出清单只在面板上按」挡着——这一段谁也推不动（实测过一次）。
    // 按钮只由闸表决定（review 这一格说的是「收活的那一段、有新改动、没人在判」）。
    // 原来这里自己再算一遍四条件，与 gatesOf 走散过一次：规则说能按，页面上没按钮。
    (gates?.review?.open === true && gates.review.segment === segment.id
      ? '<p class="why">这一段碰了要审的路径：' + esc(pathsOf(session, segment).join("  ")) + "</p>" +
        '<form class="gate small" data-gate="review-start" data-segment="' + esc(segment.id) + '">' +
        '<span class="gask">审查由你按下才开始</span>' +
        '<button class="gpress" type="submit">开始审查 ' + esc(segment.id) + "</button></form>"
      : "") +
    (state === "stale"
      ? judging
        ? '<p class="why">上一份结论审的是旧内容：新的一份已经交出去了，正在判</p>'
        : '<p class="why">结论早于最后一次交付：审的是旧内容，要重审一次</p>'
      : "") +
    (review
      ? '<p class="revline"><span class="k">审查</span>' + esc(review.by) + " · " + when(review.at, zone) +
        " · " + esc(String(review.brief).split(/[\\/]/).pop()) + (review.findings.length ? " · 发现 " + review.findings.length + " 条" : " · 无发现") +
        (review.rework && review.rework.length ? " · 退回 " + esc(review.rework.join("、")) : "") + "</p>"
      : "") +
    (review && review.findings.length
      ? '<div class="fds"><p class="fdshead"><span class="k">审查者点了 ' + review.findings.length +
        ' 条</span><span class="fx">点开看依据</span></p>' + findingList(review.findings) + "</div>"
      : "") +
    // 段里的条目与清单同一个次序：在做（一条）→ 等着 → 已完成 → 撤回或放弃。
    '<div class="tasks">' +
      groupsOf(tasks)
        .map((group) =>
          '<p class="tgroup" data-group="' + group.key + '">' + group.label + " · " + group.tasks.length + " 条</p>" +
          group.tasks.map((task) => taskRow(task, zone, anchors, session)).join(""),
        )
        .join("") +
      "</div>" +
    "</article>"
  );
}
