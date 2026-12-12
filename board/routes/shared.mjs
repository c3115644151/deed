// board/routes/shared：几条路共用的事——重放、账本读不动时怎么说、这台机器的时区与代码指纹。
//
// 拆路由不是拆判断：每条路做什么在 board/routes/<路>.mjs，这里只有它们脚下那几行。
import fs from "node:fs";
import path from "node:path";
import { UnknownKindError } from "../../core/events/index.mjs";
import { fold } from "../../core/fold.mjs";
import { readEvents } from "../../lib/store.mjs";
import { currentVersion, unknownKindNotice } from "../../lib/version.mjs";
import { buildNow } from "../../lib/panel.mjs";

export function snapshot(root) {
  // A panel that vanishes because one ledger line is malformed is worse than a
  // panel that says so: the caller catches and renders the reason instead.
  const events = readEvents(root);
  const doc = fold(events);
  return { doc, events, config: doc.config };
}

// 两种读不动的原因走两套话：账本比程序新要升级，这一行坏了要挪走。
export const escape = (text) => String(text ?? "").replace(/[<&]/g, (c) => (c === "<" ? "&lt;" : "&amp;"));

// /state 与 SSE 只带一句：和页面同一个判断，不另说一套。
export const brokenText = (error) => {
  const notice = error instanceof UnknownKindError ? unknownKindNotice(error.kind, error.writer, currentVersion(), error.meaning) : null;
  return notice ? notice.headline + " · " + notice.advice : String(error && error.message ? error.message : error);
};

export function brokenPage(error) {
  const notice = error instanceof UnknownKindError ? unknownKindNotice(error.kind, error.writer, currentVersion(), error.meaning) : null;
  const title = notice?.newer ? "账本比 deed 新" : "账本里有读不动的行";
  const lead = notice?.newer
    ? "页面照旧只读：这本账是更新的 deed 写的，升级之后这一行就能读，别删也别挪。"
    : "页面照旧只读，事实停留在最后一次能读通的位置。修法是先定位、再决定：";
  return (
    "<!doctype html>\n<html lang=\"zh-CN\"><head><meta charset=\"utf-8\">" +
    "<title>deed · " + title + "</title></head>" +
    "<body style=\"font:15px/1.7 system-ui;margin:4vh auto;max-width:44rem;padding:0 1.5rem;background:#fbf9f5;color:#1c1a17\">" +
    "<h1 style=\"font-size:1.2rem\">" + title + "</h1>" +
    "<p>" + lead + "</p>" +
    "<pre style=\"background:#f1ece3;padding:.8rem 1rem;overflow:auto\">deed check --ledger</pre>" +
    "<p style=\"color:#6b6255\">" +
    escape(notice ? notice.headline : (error && error.message ? error.message : error)) +
    "</p>" + (notice ? "<p style=\"color:#6b6255\">" + escape(notice.advice) + "</p>" : "") +
    "</body></html>\n"
  );
}

// 页面里静态件的地址：单工作区是 /pulse/，hub 里是 /p/<id>/pulse/——从请求自己的路径前缀算出来。
// 写死一个 /pulse/ 在 hub 下就会去根的 /pulse/ 找样式表，那是别人的门。
export const baseOf = (req) => {
  const full = new URL(req.url, "http://localhost").pathname;
  const at = full.indexOf("/pulse");
  return (at >= 0 ? full.slice(0, at) : full.replace(/\/+$/u, "")) + "/pulse/";
};

export const zoneOfMachine = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

// 这个进程是谁：路径、pid、端口、代码指纹。一个问题就能回答「这条页面是不是这个工作区的、
// 手里的代码是不是最新的」——没有这个答案，端口上坐着谁只能靠猜，猜错就会同时开着两个面板。
let seenBuild = null;
export const buildCached = () => {
  const now = Date.now();
  if (seenBuild !== null && now - seenBuild.at < 1000) return seenBuild.build;
  seenBuild = { at: now, build: buildNow() };
  return seenBuild.build;
};

export const identity = (root, port) => ({ deed: true, root: path.resolve(root), pid: process.pid, port, build: buildCached() });

export const body = (res, code, text, type = "text/plain; charset=utf-8", extra = {}) => {
  res.writeHead(code, { "content-type": type, ...extra });
  res.end(text);
};
