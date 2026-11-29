// discuss: 讨论屏——一条时间线（你说的话与我的回复按当时顺序并排）加一栏要点与议题。
// 屏只负责把两栏摆在一起；议题卡上的字面在 topics.mjs，时间线上的每一条在下面。

import { turnNumbers } from "../../core/facts/turns.mjs";
import { esc, screenHead, when } from "./parts.mjs";
import { topicCard } from "./topics.mjs";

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
  // 一条时间线：轮次与回复按当时发生的顺序并排，谁说的写在左边。
  // 回复原文可能很长（我的一句话就是几百字），所以默认折起，点开看全文。
  const line = (who, at, text, anchor) => {
    const long = text.length > 240;
    return (
      '<li class="turn ' + who + '"' + (anchor ? ' id="' + esc(anchor) + '"' : "") + '>' +
      '<span class="tclock">' + when(at, zone) + "</span>" +
      '<span class="twho">' + (who === "user" ? "你" : "我") + "</span>" +
      (long
        ? '<details class="tsaid"><summary>' + esc(text.slice(0, 240)) + "…</summary>" +
          '<p class="tfull">' + esc(text) + "</p></details>"
        : '<p class="tsaid">' + esc(text) + "</p>") +
      "</li>"
    );
  };
  const timeline = [
    ...turns.map((one) => ({ at: one.at, who: one.who === "user" ? "user" : "agent", text: one.said,
      anchor: one.who === "user" ? "turn-" + numbers.get(one.at) : null })),
    ...replies.map((one) => ({ at: one.at, who: "agent", text: one.text, anchor: null })),
  ].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const row = (one) => line(one.who, one.at, one.text, one.anchor);
  const live = topics.filter((one) => one.state !== "released").length;
  return (
    '<section class="screen' + (on ? " on" : "") + '" data-screen="discuss" id="screen-discuss">' +
    screenHead("01", "讨论", "你说的每一句、留下的要点、长出来的议题", turns.filter((one) => one.who === "user").length + " 轮 · " + livePoints.length + " 条要点 · " + live + " 个议题") +
    '<div class="cols">' +
    '<div class="col logs">' +
    (timeline.length
      ? '<ol class="turns">' + [...timeline].reverse().map(row).join("") + "</ol>"
      : '<p class="quiet">还没有轮次</p>') +
    "</div>" +
    '<aside class="side">' +
    '<h3 class="colh">灵感清单 · 要点</h3>' +
    (livePoints.length
      ? '<ul class="qlist">' + [...livePoints].reverse().map((p) =>
          '<li class="clue" id="' + esc(p.id) + '"><span class="aid">' + esc(p.id) + "</span> " + esc(p.text) + "</li>",
        ).join("") + "</ul>"
      : '<p class="quiet">没有还散着的要点</p>') +
    '<h3 class="colh">核心议题</h3>' +
    (topicRows ? '<ol class="qlist">' + topicRows + "</ol>" : '<p class="quiet">还没有议题</p>') +
    "</aside>" +
    "</div></section>"
  );
}
