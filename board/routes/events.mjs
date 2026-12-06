// board/routes/events：GET /events —— 一条 SSE，账本一动就说一句。
//
// 它是「屏幕上是活的」这件事的唯一来源：hello 带代码指纹（换了就整页重来）、
// change 带事件条数、broken 带一句读不动的理由（流不关，下一条好行照样能用）。
import fs from "node:fs";
import path from "node:path";
import { readEvents } from "../../lib/store.mjs";
import { when } from "../render/parts.mjs";
import { brokenText, buildCached, zoneOfMachine } from "./shared.mjs";

export const eventsRoute = ({ req, res, url, root, onStream }) => {
  if (url.pathname !== "/events") return false;
  if (onStream) onStream(1);
  let closed = false;
  res.writeHead(200, {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-store",
    connection: "keep-alive",
  });
  // Same zone as the page: one moment must not read two ways on one screen.
  // hello 带上"这一版代码的指纹"：页面拿它和自己手上那版比，换了就整页重来。
  // 没有这个，面板换代之后页面上还是旧代码（浏览器不会替你重新载入）。
  res.write(`event: hello\ndata: ${JSON.stringify({ at: when(new Date().toISOString(), zoneOfMachine()), build: buildCached() })}\n\n`);
  let timer = null;
  // A workspace that was never initialised has no ledger yet: attach when
  // it appears instead of dying with ENOENT on the first request.
  // 账本分两本（ledger/global/*.jsonl 与 ledger/S01.jsonl），所以盯的是 ledger 这一层，
  // 递归盖住按月份分片的全局账——只盯一个子目录会漏掉另一本里的写入。
  let watcher = null;
  const attach = () => {
    if (watcher) return;
    try {
      watcher = fs.watch(path.join(root, ".deed", "ledger"), { recursive: true }, () => {
        // Debounce: one append can arrive as several change notifications.
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          timer = null;
          let count;
          try {
            count = readEvents(root).length;
          } catch (error) {
            // Do not close the stream on a malformed append: the client shows
            // the reason and stays connected for the next good write.
            res.write(`event: broken\ndata: ${brokenText(error).replace(/\n/g, " ")}\n\n`);
            return;
          }
          res.write(`event: change\ndata: ${count}\n\n`);
        }, 60);
      });
      watcher.on("error", () => {
        watcher = null;
      });
    } catch {
      watcher = null;
    }
  };
  attach();
  const waiting = setInterval(attach, 1000);
  const ping = setInterval(() => res.write(": ping\n\n"), 25000);
  const close = () => {
    if (closed) return;
    closed = true;
    if (onStream) onStream(-1);
    clearInterval(ping);
    clearInterval(waiting);
    if (timer) clearTimeout(timer);
    watcher?.close();
    res.end();
  };
  req.on("close", close);
  // 流开着：这条请求不结束，返回 true 只是告诉分派「有人接手了」。
  return true;
};
