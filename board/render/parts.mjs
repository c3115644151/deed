// parts: 一页 HTML 里那些不带判断的小件——转义、时区、标记、命令按钮、屏头、
// 依据里的直链、签收清单的一行，以及各屏共用的几个词表。
// 它们只把值拼成字符串，回答的是「这一小段 HTML 长什么样」。
import { proofsOf } from "../../core/facts/task.mjs";

export const esc = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const FORMATTERS = new Map();

function formatterFor(zone) {
  const key = zone ?? "UTC";
  let formatter = FORMATTERS.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: key,
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    FORMATTERS.set(key, formatter);
  }
  return formatter;
}

// The ledger keeps UTC. Which zone the page prints is an argument, not the
// machine's setting: the same document and the same zone render the same bytes.
export function when(at, zone = "UTC") {
  if (!at) return "—";
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return String(at);
  const parts = {};
  for (const one of formatterFor(zone).formatToParts(date)) parts[one.type] = one.value;
  return parts.month + "/" + parts.day + " " + parts.hour + ":" + parts.minute;
}

export const LED = { todo: "todo", done: "done", accepted: "accepted", deferred: "deferred", dropped: "dropped" };
export const STATUS_WORD = { todo: "未做", done: "已交付 · 待判", accepted: "已判", deferred: "延后", dropped: "放弃" };
export const READING = { idle: "空", discuss: "讨论", execute: "执行", accept: "验收" };
export const PLACE = { idle: "没有在推进的会话", discuss: "讨论中", execute: "执行中", accept: "已完成，等待签收" };
export const STAMP = { exempt: "免审", missing: "可审查", empty: "无可判定内容", pass: "审查通过", fail: "审查不合格", skip: "跳过", stale: "需要重审" };

export const tag = (kind, text) => '<span class="tag ' + kind + '">' + esc(text) + "</span>";
const cut = (text) => String(text ?? "");

// 同一条交付记了哪些字节：答案在 core/facts/task.mjs 的 proofsOf。
export const pinsOf = proofsOf;

export function chip(digest, className) {
  if (!digest) return "";
  return (
    '<button class="dig ' + (className ?? "") + '" type="button" data-copy="' + esc(digest) +
    '" title="' + esc(digest) + " 点一下复制" + '"><span class="dn">' + esc(digest.slice(0, 8)) +
    '</span><span class="dc">sha</span></button>'
  );
}

export function cmd(text, extra) {
  return (
    '<button type="button" class="cmd ' + (extra ?? "") + '" data-copy="' + esc(text) +
    '" title="点一下复制"><span class="sig">$</span>' + esc(text) + "</button>"
  );
}

// 这一屏的目录：段号 / 议题号排成一行，点一下跳过去。一百多条记录之后，
// "找议题"不该等于往下翻几十屏。
export function screenNav(items, label) {
  const live = (items ?? []).filter(Boolean);
  // 目录可以空（这一屏只有一两个段），但「找」这一格不该跟着消失。
  return (
    '<nav class="snips" aria-label="' + esc(label ?? "这一屏有什么") + '">' +
    (live.length === 0 ? "" : '<span class="snlabel">' + esc(label ?? "跳到") + "</span>" + live.map((one) => '<a class="snip" href="#' + esc(one.id) + '" data-screen="' + esc(one.screen ?? "") + '">' + esc(one.id) +
      (one.note ? '<i>' + esc(one.note) + "</i>" : "") + "</a>").join("")) +
    // 找东西：按号或标题过滤这一屏。数据再多一档，也不必先滚一遍。
    '<input class="find" type="search" placeholder="找 · 号或标题" aria-label="找号或标题" data-find>' +
    '<span class="keys"><b>/</b> 找 <b>1 2 3</b> 切屏 <b>j k</b> 上下</span>' +
    "</nav>"
  );
}

export function screenHead(index, name, note, meter) {
  return (
    '<header class="shd"><span class="sidx">' + index + '</span><h2 class="sname">' + name +
    '</h2><span class="snote">' + esc(note) + '</span><span class="smeter">' + esc(meter) + "</span></header>"
  );
}

// 依据里写 P14 / I1 / 第 N 轮，就做成直链；不存在的号原样留字，不造死链。
// 只认账本里真有的锚点——引用说不存在的东西，该看得出来它没接上。
export function linkRefs(text, anchors) {
  const src = String(text ?? "");
  const re = /(\b[PI]\d+\b|第\s*\d+\s*轮)/gu;
  let out = "", last = 0, m;
  while ((m = re.exec(src)) !== null) {
    out += esc(src.slice(last, m.index));
    const tok = m[0];
    const isId = /^[PI]\d+$/u.test(tok);
    let href = null;
    if (isId) {
      if (anchors.ids.has(tok)) href = tok;
    } else {
      const n = Number(/(\d+)/u.exec(tok)[1]);
      if (n >= 1 && n <= anchors.turns.size) href = "turn-" + n;
    }
    out += href
      ? '<a class="xref" href="#' + href + '" data-screen="discuss">' + esc(tok) + "</a>"
      : esc(tok);
    last = m.index + tok.length;
  }
  return out + esc(src.slice(last));
}

export function check(ok, label, why) {
  return (
    '<li class="chk' + (ok ? " ok" : "") + '"><span class="cbox">' + (ok ? "✓" : "✕") + "</span>" +
    '<span class="clabel">' + esc(label) + "</span>" +
    (why ? '<span class="cwhy">' + esc(why) + "</span>" : "") + "</li>"
  );
}
