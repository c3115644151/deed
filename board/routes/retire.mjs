// board/routes/retire：POST /__deed/retire —— 让位。这个号要给新代码用了。,// 谁都不是杀手：面板自己收摊，端口随之放开。
import { clearPanel } from "../../lib/panel.mjs";

export const retireRoute = ({ req, res, url, root, onStream, onRetire }) => {
  if (!(req.method === "POST" && url.pathname === "/__deed/retire")) return false;
    const peer = req.socket.remoteAddress ?? "";
    const local = peer === "127.0.0.1" || peer === "::1" || peer === "::ffff:127.0.0.1";
    if (!local) {
      res.writeHead(403, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: false, why: "只在这台机器上让位" }) + "\n");
      return;
    }
    res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(JSON.stringify({ ok: true, pid: process.pid }) + "\n");
    // 先把话说完再收摊：对方要拿到 200 才会把这一格当成空的。
    setTimeout(() => {
      clearPanel(root, process.pid);
      if (onRetire) onRetire();
      else process.exit(0);
    }, 60);

  return true;
};
