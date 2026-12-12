// directive: 页面顶上那一块「下一步是谁、要做什么」——指令原文、谁欠着、
// 还没结的与待判的各几条，以及那条命令。
//
// 欠着几条只在这一期真的有条目时才说得出来：没有一期、或者清单还是空的，
// 「都结了 · 无待判」是假话——那两句只有在一期里每条条目都有结果时才成立。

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

// 欠着几条：只在有这一期、且清单里真有条目时说。空着的时候说「还没有一期」，
// 那才是这一页此刻的事实；写「都结了」等于替一份还没开始的事宣布完成。
function debtOf(open) {
  if (!open) return "还没有在推进的一期";
  if (open.tasks.length === 0) return "清单里还没有条目";
  const owed = open.tasks.filter((task) => task.status === "todo").length;
  const pending = open.tasks.filter((task) => task.status === "done").length;
  return (owed ? "还没结 " + owed : "都结了") + "　" + (pending ? "待判 " + pending : "无待判");
}

export function directive(step, open, where) {
  if (!step) return "";
  const body = String(step.full ?? step.text ?? "");
  const stop = body.search(/[：。；]/);
  const subject = stop > 1 ? body.slice(0, stop) : body.slice(0, 24);
  const note = body.slice(subject.length).replace(/^[：。；，\s]+/, "");
  return (
    '<section class="directive" data-who="' + esc(step.who) + '">' +
    '<div class="dtop"><span class="dlabel">指令 / directive</span>' +
    '<span class="dwho">下一步 · ' + esc(step.who) + "</span>" +
    '<span class="debt">' + esc(debtOf(open)) + "</span></div>" +
    '<p class="dwhat">' + esc(step.what) + (subject ? " · " + esc(subject) : "") + "</p>" +
    (note ? '<p class="dnote">' + esc(note) + "</p>" : "") +
    '<div class="dline">' + cmd(step.command) + "</div>" +
    (where && step.who === "user" ? askLine(step, where) : "") +
    "</section>"
  );
}
