// segmentcard: 一段收了多少活、走到哪一步——条数、进度、审查结论、段里的条目。
// 一段自己的路径清单也从这里出（审查要说的就是「碰了哪几条」）。


import { groupsOf } from "../../core/policy/session.mjs";

import { reviewOf } from "../../core/policy/review/verdict.mjs";
import { reviewState } from "../../core/policy/review/state.mjs";

import { STAGE, stageOf } from "../../core/policy/stage.mjs";
import { byOrder, countIn } from "../../core/policy/task.mjs";
import { STAMP, esc, tag, when } from "./parts.mjs";
import { findingList } from "./findings.mjs";
import { taskRow } from "./taskcard.mjs";

export function pathsOf(session, segment) {
  const files = session.tasks.filter((task) => task.segment === segment.id).flatMap((task) => [...(task.files ?? []), ...(task.changed ?? [])]);
  return [...new Set(files)].sort();
}

// 已经了结的两组只报数：一段走过几十条之后，把「已完成」逐条铺开只是把要做的那一条推远。
// 要翻的时候点开——号仍在，只是不在第一眼。
const settledNames = new Set(["settled", "closed"]);

const groupBlock = (group, zone, anchors, session) => {
  const head = '<p class="tgroup" data-group="' + group.key + '">' + group.label + " · " + group.tasks.length + " 条</p>";
  if (group.tasks.length === 0) return "";
  const rows = group.tasks.map((task) => taskRow(task, zone, anchors, session)).join("");
  if (!settledNames.has(group.key)) return head + rows;
  const ids = group.tasks.map((task) => task.id).join(" ");
  return (
    '<details class="tfold" data-group="' + group.key + '"><summary class="tgroup">' + group.label + " · " +
    group.tasks.length + " 条 · " + ids + "</summary>" + rows + "</details>"
  );
};

export function segmentBlock(session, segment, index, config, zone, anchors, gates = null) {
  const count = countIn(session, segment);
  const state = reviewState(config, session, segment);
  const review = reviewOf(session, segment);
  // 这一段此刻是什么样，只问 policy 的 stageOf；这一格不再自己排一条优先级链。
  // 从前它的第一条就是"不是收活段 → 等前面"，于是在判的段被说成"等前面"，
  // 而同一个段在"正在判"的面板其他地方又说成在判。
  const stage = stageOf(session, segment, config);
  const here = stage === "taking" || stage === "judging" || stage === "waiting" || stage === "stale";
  const stamp =
    stage === "judging" ? tag("grit", STAGE.judging) :
    stage === "waiting" ? tag("pass", "判过") :
    stage === "stale" ? tag("grit", STAGE.stale) :
    stage === "queued" ? tag("quiet", STAGE.queued) :
    stage === "sealed" ? tag("quiet", "免审") :
    segment.verdict === "rework" ? tag("fail", "打回") : tag(state === "pass" ? "quiet" : "grit", STAMP[state] ?? "要审");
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
    // 按钮只由闸表决定（review 这一格说的是「收活的那一段、有新改动、没人在判」）。
    // 原来这里自己再算一遍四条件，与 gatesOf 走散过一次：规则说能按，页面上没按钮。
    (gates?.review?.open === true && gates.review.segment === segment.id
      ? '<p class="why">这一段碰了要审的路径：' + esc(pathsOf(session, segment).join("  ")) + "</p>" +
        '<form class="gate small" data-gate="review-start" data-segment="' + esc(segment.id) + '">' +
        '<span class="gask">审查由你按下才开始</span>' +
        '<button class="gpress" type="submit">开始审查 ' + esc(segment.id) + "</button></form>"
      : "") +
    (stage === "stale"
      ? '<p class="why">结论早于最后一次交付：审的是旧内容，要重审一次</p>'
      : stage === "judging" && state === "stale"
        ? '<p class="why">上一份结论审的是旧内容：新的一份已经交出去了，正在判</p>'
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
      groupsOf(tasks).map((group) => groupBlock(group, zone, anchors, session)).join("") +
      "</div>" +
    "</div></details>"
  );
}
