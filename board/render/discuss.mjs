// discuss: 讨论屏——先是四格（现在定到哪了），再是原文时间线（怎么走到这里的）。
// 屏只负责摆顺序；四格的画法在 decide.mjs，两条长列表在 feeds.mjs。
import { turnNumbers } from "../../core/facts/turns.mjs";
import { esc, screenHead, screenNav } from "./parts.mjs";
import { turnLine, turnsBlock } from "./feeds.mjs";
import { boxesBlock, boxNips, mainBlock } from "./decide.mjs";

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
  const standing = (session?.decided ?? []).filter((one) => one.overturnedAt === null).length;
  const opens = (session?.opens ?? []).filter((one) => one.resolvedAt === null).length;
  return (
    '<section class="screen' + (on ? " on" : "") + '" data-screen="discuss" id="screen-discuss">' +
    screenHead("01", "讨论", "定到哪了、还差什么", turns.filter((one) => one.who === "user").length + " 轮 · 已定 " + standing + " · 未定 " + opens) +
    screenNav(boxNips(session), "四格") +
    '<div class="cols">' +
    '<div class="col boxes-col" id="mainline">' +
    mainBlock(session) +
    boxesBlock(session) +
    "</div>" +
    '<aside class="side">' +
    '<h3 class="colh">原文 · 怎么走到这里的</h3>' +
    turnsBlock(timeline, row, 12) +
    "</aside>" +
    "</div></section>"
  );
}
