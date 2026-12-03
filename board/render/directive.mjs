// directive: 页面顶上那一块「下一步是谁、要做什么」——指令原文、谁欠着、
// 还没结的与待判的各几条，以及那条命令。

import { cmd, esc } from "./parts.mjs";

// 这一步要人按的那一下，就长在这一块里：一句「下一步 · user」不够，
// 人还得知道去哪一屏找那个按钮，找见了才能按——而找按钮这件事本身就是多余的。
// 要填字的（签收要写一句原话）给一条跳到那张卡的链接——那里的输入不能在这里另起一份。
const JUMP = { "sign-clear": { screen: "accept", word: "去签收，写下你要的那一句" } };

function askLine(step, where) {
  const jump = JUMP[step.kind];
  if (!jump) return "";
  return '<p class="djump"><a href="#screen-' + jump.screen + '">' + esc(jump.word) + " ↗</a></p>";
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
    (where && step.who === "user" ? askLine(step, where) : "") +
    "</section>"
  );
}
