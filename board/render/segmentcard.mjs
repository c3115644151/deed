// segmentcard: 一段收了多少活、走到哪一步——条数、进度、审查结论、段里的条目。
// 一段自己的路径清单也从这里出（审查要说的就是「碰了哪几条」）。


import { groupsOf } from "../../core/mechanisms/executors/session.mjs";

import { reviewOf } from "../../core/policy/review/verdict.mjs";
import { reviewState } from "../../core/policy/review/state.mjs";

import { STAGE, stageOf } from "../../core/policy/stage.mjs";
import { byOrder, countIn } from "../../core/policy/task.mjs";
import { STAMP, esc, tag, when } from "./parts.mjs";
import { findingList } from "./findings.mjs";
import { taskRow } from "./taskcard.mjs";
import { groupBlock } from "./groups.mjs";

export function pathsOf(session, segment) {
  const files = session.tasks.filter((task) => task.segment === segment.id).flatMap((task) => [...(task.files ?? []), ...(task.changed ?? [])]);
  return [...new Set(files)].sort();
}

export function segmentBlock(session, segment, index, config, zone, anchors, gates = null) {
  const count = countIn(session, segment);
  const state = reviewState(config, session, segment);
  const review = reviewOf(session, segment);
  // 这一段此刻是什么样，只问 policy 的 stageOf；这一格不再自己排一条优先级链。
  // 从前它的第一条就是"不是接收交付段 → 等前面"，于是在判的段被说成"等前面"，
  // 而同一个段在"正在判"的面板其他地方又说成在判。
  const stage = stageOf(session, segment, config);
  const here = stage === "taking" || stage === "judging";
  // 已发出的那份清单还没人回答：这一段在判。判决那一层退场之后，一段不再等任何人点头——
  // 关了没有由 reviewState 的另一句说（判过/要重审/免审）。
  const stamp =
    stage === "judging" ? tag("grit", STAGE.judging) :
    stage === "taking" ? tag("grit", STAGE.taking) :
    stage === "queued" ? tag("quiet", STAGE.queued) :
    segment.verdict === "rework" ? tag("fail", "打回") : tag(state === "pass" || state === "skip" ? "quiet" : "grit", STAMP[state] ?? "要审");
  const tasks = byOrder(session.tasks.filter((task) => task.segment === segment.id));
  return (
    // 一段一折：当前这一段默认展开，别的收起——几十段铺开时，找一段要翻很久。
    '<details class="seg' + (here ? " here" : "") + '" id="' + esc(segment.id) + '"' + (here ? " open" : "") + ">" +
    '<summary class="segbar">' +
    '<span class="sidx">' + String(index).padStart(2, "0") + "</span>" +
    '<span class="sid">' + esc(segment.id) + "</span>" +
    '<span class="scount">' + count.total + " 条 · 未做 " + count.todo + " · 已交付 " + (count.done + count.accepted) + "</span>" +
    '<span class="smeter2" title="' + (count.done + count.accepted) + " / " + count.total + '">' +
    '<span class="sfill" style="width:' + Math.round(((count.done + count.accepted) / Math.max(1, count.total)) * 100) + '%"></span></span>' +
    '<span class="swhen">' + when(segment.openedAt, zone) + (segment.closedAt ? " → " + when(segment.closedAt, zone) : "") + "</span>" +
    '<span class="stamp">' + stamp + "</span>" +
    "</summary>" +
    '<div class="segbody">' +
    // 「要审」和「要重审」是同一扇门：结论旧了也得有按钮，不然人只剩一句「要重审」，
    // agent 又被「出清单只在面板上按」挡着——这一段谁也推不动（实测过一次）。
    // 按钮只由闸表决定（review 这一格说的是「接收交付的那一段、有新改动、没人在判」）。
    // 原来这里自己再算一遍四条件，与 gatesOf 走散过一次：规则说能按，页面上没按钮。
    (gates?.review?.open === true && gates.review.segment === segment.id
      ? '<p class="why">这一段碰了要审的路径：' + esc(pathsOf(session, segment).join("  ")) + "</p>" +
        '<form class="gate small" data-gate="review-start" data-segment="' + esc(segment.id) + '">' +
        '<span class="gask">这一段可以审查（审查可选，也可跳过）</span>' +
        '<button class="gpress" type="submit">开始审查 ' + esc(segment.id) + "</button></form>"
      : "") +
    (stage === "stale"
      ? '<p class="why">结论早于最后一次交付：结论针对旧内容，需要重新审查</p>'
      : stage === "judging" && state === "stale"
        ? '<p class="why">上一份结论针对旧内容；新清单已发出，正在审查</p>'
        : "") +
    (review
      ? '<p class="revline"><span class="k">审查</span>' + esc(review.by) + " · " + when(review.at, zone) +
        " · " + esc(String(review.brief).split(/[\\/]/).pop()) + (review.findings.length ? " · 发现 " + review.findings.length + " 条" : " · 无发现") +
        (review.rework && review.rework.length ? " · 退回 " + esc(review.rework.join("、")) : "") + "</p>"
      : "") +
    (review && review.findings.length
      ? '<div class="fds"><p class="fdshead"><span class="k">审查者点了 ' + review.findings.length +
        ' 条</span><span class="fx">展开依据</span></p>' + findingList(review.findings) + "</div>"
      : "") +
    // 段里的条目与清单同一个次序：在做（一条）→ 等着 → 已完成 → 撤回或放弃。
    '<div class="tasks">' +
      groupsOf(tasks).map((group) => groupBlock(group, zone, anchors, session)).join("") +
      "</div>" +
    "</div></details>"
  );
}
