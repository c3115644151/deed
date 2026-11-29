// discuss: 讨论屏——一条时间线（你说的话与我的回复按当时顺序并排）加一栏要点与议题。
// 屏只负责把两栏摆在一起；议题卡上的字面在 topics.mjs，时间线与要点两条长列表在 feeds.mjs。

import { turnNumbers } from "../../core/facts/turns.mjs";
import { esc, screenHead, screenNav, when } from "./parts.mjs";
import { pointBlock, turnLine, turnsBlock } from "./feeds.mjs";
import { topicCard } from "./topics.mjs";

// 目录条上那一排议题：一项一个号，后面跟着它到哪一步了。
const topiNip = (t) => ({ id: t.id, screen: "discuss", note: t.state === "released" ? "锁定" : t.state === "established" ? "成立" : "草稿" });
const topicNips = (topics) => [...topics].reverse().map(topiNip);

export function discussScreen(session, zone, on, gates) {
  const turns = session ? session.turns : [];
  // 原文是两半：人说的（轮次）与我说的话（回复）。以前只画了前一半，
  // 于是屏幕上看着像"只有用户在说话"——账本里两半都在，界面得把它们并到一条时间线上。
  const replies = session ? (session.replies ?? []) : [];
  const points = session ? (session.points ?? []) : [];
  const topics = session ? (session.topics ?? []) : [];
  const livePoints = points.filter((one) => !one.absorbedBy);
  const numbers = turnNumbers(session ?? { turns: [] });
  const topicRows = [...topics].reverse().map((t) => topicCard(t, points, numbers.size, gates)).join("");
  const timeline = [
    ...turns.map((one) => ({ at: one.at, who: one.who === "user" ? "user" : "agent", text: one.said,
      anchor: one.who === "user" ? "turn-" + numbers.get(one.at) : null })),
    ...replies.map((one) => ({ at: one.at, who: "agent", text: one.text, anchor: null })),
  ].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const row = (one) => turnLine(one.who, one.at, one.text, one.anchor, zone);
  // 一条要点就一行：编号 + 那句话。要点一多，整栏会被它撑满。
  const clueRow = (p) =>
    '<li class="clue" id="' + esc(p.id) + '"><span class="aid">' + esc(p.id) + "</span> " + esc(p.text) + "</li>";
  const live = topics.filter((one) => one.state !== "released").length;
  return (
    '<section class="screen' + (on ? " on" : "") + '" data-screen="discuss" id="screen-discuss">' +
    screenHead("01", "讨论", "你说的每一句、留下的要点、长出来的议题", turns.filter((one) => one.who === "user").length + " 轮 · " + livePoints.length + " 条要点 · " + live + " 个议题") +
    screenNav(topicNips(topics), "议题") +
    '<div class="cols topics-first">' +
    '<div class="col logs">' +
    turnsBlock(timeline, row, 20) +
    "</div>" +
    '<aside class="side">' +
    // 议题排在要点前面：找议题是这一屏最常见的动作，而要点可以很长。
    '<h3 class="colh">核心议题</h3>' +
    (topicRows ? '<ol class="qlist">' + topicRows + "</ol>" : '<p class="quiet">还没有议题</p>') +
    '<h3 class="colh">灵感清单 · 要点</h3>' +
    pointBlock(livePoints, clueRow, 8) +
    "</aside>" +
    "</div></section>"
  );
}
