// board/routes/gate：POST /gate —— 面板唯一收的写入口。
//
// 三道前置：只在这台机器上按（来源是本机）、要是同源页面（不许跨站）、正文看得懂。
// 回执只说「记下了什么」：没有新的一行（已经出过清单）时就只说这件事，不编一条不存在的回执。
import { applyGate } from "../gates.mjs";

const LOCAL = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

const refuse = (res, code, why) => {
  res.writeHead(code, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ ok: false, why }) + "\n");
};

export const gateRoute = ({ req, res, url, root }) => {
  if (req.method !== "POST") return false;
  if (url.pathname !== "/gate") {
    res.writeHead(405, { allow: "GET, HEAD, POST /gate", "content-type": "text/plain; charset=utf-8" });
    res.end("只读：这个面板只收 /gate 这一处写入\n");
    return true;
  }
  // 只在跑它的这台机器上按：来源要是指向它自己的页面，也不许跨站。
  const peer = req.socket.remoteAddress ?? "";
  const origin = req.headers.origin ?? "";
  const host = req.headers.host ?? "";
  const same = !origin || origin.replace(/^https?:\/\//u, "") === host;
  if (!LOCAL.has(peer) || !same) {
    refuse(res, 403, "这个闸只在这台机器上的这一页里按");
    return true;
  }
  let body = "";
  req.on("data", (chunk) => {
    body += chunk;
    if (body.length > 8192) req.destroy();
  });
  req.on("end", () => {
    let asked;
    try {
      asked = body ? JSON.parse(body) : {};
    } catch {
      refuse(res, 400, "看不懂这一行");
      return;
    }
    try {
      const { ev } = applyGate(root, asked);
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      res.end(JSON.stringify(ev ? { ok: true, kind: ev.k, by: ev.by, via: ev.via } : { ok: true, kind: null }) + "\n");
    } catch (error) {
      refuse(res, 400, String(error.message ?? error));
    }
  });
  return true;
};
