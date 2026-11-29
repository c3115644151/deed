// render: document -> one page of HTML. Pure: same document, same bytes.
// The page is one screen per state: 讨论 shows what was said and what waits on
// you, 执行 shows the tasks and what they delivered, 验收 shows the conclusion
// and the sign. The ledger, the hashes and the thresholds stay behind them --
// they are how the answer is computed, not what the reader came for.
//
// 这个文件只回答「整页由哪些块拼起来」：外壳（头部、三屏切换条、页脚）、
// 指令、三屏、档案，按顺序拼成一页；每一块的字面都在它自己那个文件里。

import { nextAction } from "../../core/policy/step.mjs";
import { gatesOf } from "../../core/policy/gates.mjs";
import { currentSession, reading } from "../../core/policy/session.mjs";
import { openSegment } from "../../core/policy/segment.mjs";
import { signBlockers } from "../../core/policy/sign/blockers.mjs";
import { userTurns } from "../../core/facts/turns.mjs";
import { SCRIPT, STYLE } from "../page.mjs";
import { PLACE, READING, esc } from "./parts.mjs";
import { directive } from "./directive.mjs";
import { archiveBlock } from "./archive.mjs";
import { discussScreen } from "./discuss.mjs";
import { executeScreen } from "./exec.mjs";
import { acceptScreen } from "./accept.mjs";

function hud(doc, open, state, turns, events) {
  const reads =
    (events === null ? '<span class="read">账本 —</span>' : '<span class="read">账本 <b>' + events + "</b> 条</span>") +
    '<span class="read">轮 ' + turns + "</span>";
  return (
    '<header class="hud">' +
    '<div class="brand"><span class="glyph"></span><span class="name">DEED</span>' +
    '<span class="sub">pass protocol</span></div>' +
    '<div class="statebox"><span class="k">state</span><b class="v" data-state="' + esc(state) + '">' + esc(state) + "</b></div>" +
    '<div class="reads">' + reads + "</div>" +
    '<div class="tools"><button type="button" class="tool" data-filter aria-pressed="false">只看未结项</button>' +
    '<button type="button" class="tool" data-theme aria-pressed="false">明</button></div>' +
    "</header>"
  );
}

function stateTabs(doc, session, active) {
  const counts = {
    discuss: session ? userTurns(session).length : 0,
    execute: session ? session.tasks.length : 0,
    accept: session ? session.segments.filter((segment) => segment.closedAt).length : 0,
  };
  const one = (key, name, unit) =>
    '<button type="button" class="tab' + (key === active ? " on" : "") + '" data-screen="' + key +
    '" aria-pressed="' + (key === active) + '"><span class="tmark"></span><span class="tname">' + name +
    '</span><span class="tcount">' + counts[key] + " " + unit + "</span></button>";
  return (
    '<nav class="rail" aria-label="三种状态">' +
    one("discuss", "讨论", "轮") +
    '<span class="arrow"></span>' +
    one("execute", "执行", "条") +
    '<span class="arrow"></span>' +
    one("accept", "验收", "段") +
    "</nav>"
  );
}

function footer(doc, session, config, sign, state, live) {
  const tally = session
    ? session.tasks.reduce(
        (sum, task) => ({ ...sum, [task.status]: (sum[task.status] ?? 0) + 1 }),
        { todo: 0, done: 0, accepted: 0, deferred: 0, dropped: 0 },
      )
    : null;
  return (
    '<footer class="foot">' +
    '<span class="fk">账本</span><span>.deed/log · 只追加</span>' +
    (tally
      ? '<span class="ft">已判 ' + tally.accepted + "　待判 " + tally.done + "　未做 " + tally.todo + "　延后 " + tally.deferred + "　放弃 " + tally.dropped + "</span>"
      : "") +
    '<span class="fs">' + (session ? (sign.length === 0 ? "签收可行" : "签收差：" + esc(sign.join("；"))) : PLACE[reading(doc)]) + "</span>" +
    '<span class="live" id="live">' + esc(live) + "</span>" +
    "</footer>"
  );
}

export function renderBoard(doc, config, options = {}) {
  const zone = options.zone ?? "UTC";
  const events = options.events ?? null;
  const step = nextAction(doc, config);
  // 「哪个闸开着、为什么关着」只算一次，三屏与卡片都用这一份：
  // 原来页面各自算一遍（渲染一处、gatesOf 一处），走散过一次——规则说能按，页面上没按钮。
  const gates = gatesOf(doc, config);
  const session = currentSession(doc);
  const sign = session ? signBlockers(doc, session, config) : [];
  const turns = doc.sessions.reduce((sum, one) => sum + userTurns(one).length, 0);
  const stateKey = session ? reading(doc) : "discuss";
  const state = READING[stateKey];
  // 轮到人按的那两下（判决／签收）就在验收屏上：此刻把这一屏打开，别让他自己找。
  // 比的是 step.kind（这一步是哪一件事），不是 step.what（那句话怎么写）——
  // 话术改一个字，屏不该跟着换。
  const here = step.who === "user" && (step.kind === "judge" || step.kind === "sign-clear")
    ? "accept"
    : step.who === "user" && (step.kind === "topic-establish" || step.kind === "topic-export")
      ? "discuss"
      : stateKey;
  const open = session ? openSegment(session) : null;
  return (
    '<!doctype html>\n<html lang="zh-CN" data-theme="dark">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>deed · ' +
    esc(state) + "</title>\n" + STYLE + "\n</head>\n<body>\n" +
    '<div class="frame">' +
    hud(doc, session, state, turns, events) +
    (options.notice ? '<p class="notice">' + esc(options.notice) + "</p>" : "") +
    stateTabs(doc, session, here) +
    directive(step, session) +
    '<main class="screens">' +
    discussScreen(session, zone, here === "discuss", gates) +
    executeScreen(session, config, zone, here === "execute", gates) +
    acceptScreen(doc, session, config, zone, here === "accept", gates) +
    "</main>" +
    archiveBlock(doc, zone) +
    footer(doc, session, config, sign, state, "跟着账本刷新") +
    "</div>\n" + SCRIPT + "\n</body>\n</html>\n"
  );
}
