// board/routes/meta：GET /__deed —— 这个进程是谁（路径、pid、端口、代码指纹）。
import { identity } from "./shared.mjs";

export const metaRoute = ({ req, res, url, root }) => {
  if (url.pathname !== "/__deed") return false;
  res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(identity(root, req.socket.localPort), null, 1) + "\n");
  return true;
};
