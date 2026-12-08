// discuss: 讨论屏——先是这一期的名字与目标句，再是原文时间线（怎么走到这里的）。
// 四格退场了：讨论的产物以后是速记与可选计划文档（docs/DESIGN.md），屏上先只摆已有的两样。
// 屏只负责摆顺序；两条长列表在 feeds.mjs。
import { goalOf, nameOf } from "../../core/mechanisms/executors/session.mjs";
import { turnNumbers } from "../../core/facts/turns.mjs";
import { esc, screenHead, screenNav } from "./parts.mjs";
import { turnLine, turnsBlock } from "./feeds.mjs";

export function discussScreen(session, zone, on) {
  const turns = session ? session.turns : [];
  // 原文是两半：人说的（轮次）与我说的话（回复），并到一条时间线上。
  const replies = session ? (session.replies ?? []) : [];
  const numbers = turnNumbers(session ?? { turns: [] });
  const timeline = [
    ...turns.map((one) => ({ at: one.at, who: one.who === "user" ? "user" : "agent", text: one.said,
      anchor: one.who === "user" ? "turn-" + numbers.get(one.at) : null })),
    ...replies.map((one) => ({ at: one.at, who: "agent", text: one.text, anchor: null })),
  ].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const row = (one) => turnLine(one.who, one.at, one.text, one.anchor, zone);
  const rounds = turns.filter((one) => one.who === "user").length;
  const aim = session
    ? '<div class="mainline" id="aim">' +
      '<span class="mlabel">这一期</span>' +
      '<p class="mtext">' + esc(nameOf(session)) + "</p>" +
      '<span class="mmeta">目标 · ' + esc(goalOf(session) ?? "（未写；deed goal \"一句话说清这件事做成什么样\"）") + "</span>" +
      "</div>" +
      '<p class="quiet">讨论的产物是速记与计划文档；当前没有，原文列在下方</p>'
    : "";
  return (
    '<section class="screen' + (on ? " on" : "") + '" data-screen="discuss" id="screen-discuss">' +
    screenHead("01", "讨论", "这一期要做什么、各自说了什么", rounds + " 轮 · 原文 " + timeline.length + " 条") +
    // 目录里没有可跳的号了：屏上只有原文的锚点，导航条只留「找」那一格。
    screenNav([], "讨论") +
    '<div class="cols">' +
    '<div class="col">' + aim + "</div>" +
    '<aside class="side">' +
    '<h3 class="colh">原文 · 怎么走到这里的</h3>' +
    turnsBlock(timeline, row, 12) +
    "</aside>" +
    "</div></section>"
  );
}
