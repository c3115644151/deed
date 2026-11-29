// board/routes/page：GET / —— 整页。
//
// 页面按请求现算：刷新一次，看到的永远是账本此刻的样子，而不是某个构建留下的快照。
import { wordsNotice } from "../../lib/words.mjs";
import { renderBoard } from "../render/index.mjs";
import { brokenPage, snapshot, zoneOfMachine } from "./shared.mjs";

export const pageRoute = ({ req, res, url, root }) => {
  if (url.pathname !== "/") return false;
  let html;
  try {
    const { doc, events, config } = snapshot(root);
    // The notice is an input, not a lookup: the page still renders from what
    // the caller hands it, so the same facts always produce the same bytes.
    html = renderBoard(doc, config, { zone: zoneOfMachine(), events: events.length, notice: wordsNotice(root) });
  } catch (error) {
    res.writeHead(500, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    res.end(req.method === "HEAD" ? "" : brokenPage(error));
    return true;
  }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  res.end(req.method === "HEAD" ? "" : html);
  return true;
};
