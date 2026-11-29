// directive: 页面顶上那一块「下一步是谁、要做什么」——指令原文、谁欠着、
// 还没结的与待判的各几条，以及那条命令。

import { cmd, esc } from "./parts.mjs";

// 这一步要人按的那一下，就长在这一块里：一句「下一步 · user」不够，
// 人还得知道去哪一屏找那个按钮，找见了才能按。
// 只需一句话就能落账的（议题成立、确认出口）给按钮；要填字的（判决、签收）
// 给一条跳到那张卡的链接——那两处的按钮旁边有它要的输入，不在这里另起一份。
const PRESS = {
  "topic-establish": "确认议题成立",
  "topic-release": "确认议题出口",
};
const JUMP = { judge: { screen: "accept", word: "跳到结论卡" }, "sign-clear": { screen: "accept", word: "去签收" } };

function askLine(kind, topic, segment, screen) {
  const press = PRESS[kind];
  if (press) {
    return (
      '<form class="gate small" data-gate="' + esc(kind) + '" data-topic="' + esc(topic ?? "") + '">' +
      '<button class="gpress" type="submit">' + esc(press) + "</button>" +
      '<span class="gask">按下去只写一行账：谁、什么时候、按了哪一下。</span></form>'
    );
  }
  const jump = JUMP[kind];
  if (!jump) return "";
  const anchor = segment ? "#" + esc(segment) : "#screen-" + jump.screen;
  return '<p class="djump"><a href="' + anchor + '">' + esc(jump.word) + " ↗</a></p>";
}

export function directive(step, open, where) {
  if (!step) return "";
  const body = String(step.full ?? step.text ?? "");
  const stop = body.search(/[：。；]/);
  const subject = stop > 1 ? body.slice(0, stop) : body.slice(0, 24);
  const note = body.slice(subject.length).replace(/^[：。；，\s]+/, "");
  const owed = open ? open.tasks.filter((task) => task.status === "todo").length : 0;
  const pending = open ? open.tasks.filter((task) => task.status === "done").length : 0;
  return (
    '<section class="directive" data-who="' + esc(step.who) + '">' +
    '<div class="dtop"><span class="dlabel">指令 / directive</span>' +
    '<span class="dwho">下一步 · ' + esc(step.who) + "</span>" +
    '<span class="debt">' + (owed ? "还没结 " + owed : "都结了") + "　" + (pending ? "待判 " + pending : "无待判") + "</span></div>" +
    '<p class="dwhat">' + esc(step.what) + (subject ? " · " + esc(subject) : "") + "</p>" +
    (note ? '<p class="dnote">' + esc(note) + "</p>" : "") +
    '<div class="dline">' + cmd(step.command) + "</div>" +
    (where && step.who === "user" ? askLine(step.kind, where.topic, where.segment, where.screen) : "") +
    "</section>"
  );
}
