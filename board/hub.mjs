// board/hub: 一个 HTTP 进程，多个 deed 工作区。每个 /p/<id>/ 仍是那个工作区自己的读取方式；
// hub 只做路由，不持有任何项目状态，也不替任何项目算规则。
import http from "node:http";
import { buildCached, brokenPage } from "./routes/shared.mjs";
import { pageRoute } from "./routes/page.mjs";
import { pulseRoute } from "./routes/pulse.mjs";
import { stateRoute } from "./routes/state.mjs";
import { eventsRoute } from "./routes/events.mjs";
import { gateRoute } from "./routes/gate.mjs";
import { metaRoute } from "./routes/meta.mjs";
import { renderHub } from "./render/hub.mjs";
import { clearRuntime, readHub, recordRuntime, resolveProject, summaries } from "../lib/projects.mjs";
import { shouldRetire } from "./serve.mjs";

const notFound = (res, text = "没有这个项目\n") => {
  res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
  res.end(text);
};

const hubMeta = (port) => ({
  deed: true,
  hub: true,
  port,
  pid: process.pid,
  build: buildCached(),
  projects: readHub().projects.map((one) => ({ id: one.id, root: one.root, name: one.name })),
});

export function handler(onRequest = () => {}, onRetire = null, onStream = null) {
  return (req, res) => {
    onRequest();
    const url = new URL(req.url, "http://localhost");
    const port = req.socket.localPort;
    // hub 自己的身份与让位：与项目无关，先处理。
    if (url.pathname === "/__deed" && req.method !== "POST") {
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      res.end(JSON.stringify(hubMeta(port), null, 1) + "\n");
      return;
    }
    if (req.method === "POST" && url.pathname === "/__deed/retire") {
      const peer = req.socket.remoteAddress ?? "";
      const local = peer === "127.0.0.1" || peer === "::1" || peer === "::ffff:127.0.0.1";
      if (!local) {
        res.writeHead(403, { "content-type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, why: "只在这台机器上让位" }) + "\n");
        return;
      }
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      res.end(JSON.stringify({ ok: true, pid: process.pid }) + "\n");
      setTimeout(() => {
        clearRuntime(process.pid);
        if (onRetire) onRetire();
        else process.exit(0);
      }, 60);
      return;
    }
    if (url.pathname === "/projects") {
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      res.end(JSON.stringify({ port, projects: summaries() }, null, 2) + "\n");
      return;
    }
    if (url.pathname === "/") {
      let rows;
      try {
        rows = summaries();
      } catch (error) {
        res.writeHead(500, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
        res.end(req.method === "HEAD" ? "" : brokenPage(error));
        return;
      }
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end(req.method === "HEAD" ? "" : renderHub(rows, { port }));
      return;
    }

    const hit = /^\/p\/([^/]+)(\/.*)?$/u.exec(url.pathname);
    if (!hit) {
      notFound(res);
      return;
    }
    const entry = resolveProject(decodeURIComponent(hit[1]));
    if (!entry) {
      notFound(res, "没有这个项目：" + decodeURIComponent(hit[1]) + "\n");
      return;
    }
    const sub = new URL(req.url, "http://localhost");
    sub.pathname = hit[2] || "/";
    const ctx = { req, res, url: sub, root: entry.root, onStream, onRetire };
    // 项目自己的身份（/p/<id>/__deed）与页面、状态、事件、闸走同一套路由。
    if (metaRoute(ctx)) return;
    if (gateRoute(ctx)) return;
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { allow: "GET, HEAD, POST /gate", "content-type": "text/plain; charset=utf-8" });
      res.end("只读：这个面板只收 /gate 这一处写入\n");
      return;
    }
    if (pageRoute(ctx) || pulseRoute(ctx) || stateRoute(ctx) || eventsRoute(ctx)) return;
    notFound(res, "没有这个页面：" + sub.pathname + "\n");
  };
}

export function start(port, onFatal = null, options = {}) {
  let lastRequest = Date.now();
  let streams = 0;
  const server = http.createServer(
    handler(
      () => { lastRequest = Date.now(); },
      () => {
        server.close(() => {
          if (options.exit === false) return;
          process.exit(0);
        });
      },
      (delta) => {
        streams += delta;
        if (streams > 0) lastRequest = Date.now();
      },
    ),
  );
  server.on("error", (error) => {
    if (error.code !== "EADDRINUSE") throw error;
    const body = "deed hub: 端口 " + port + " 被占着\n" +
      "  先看清它是谁：curl http://127.0.0.1:" + port + "/__deed\n" +
      "  是旧 hub：deed hub --stop   不是：换一个端口 deed hub --port " + (port + 1) + "\n";
    if (onFatal) onFatal(body);
    else {
      console.error(body);
      process.exit(1);
    }
  });
  const idle = Number(process.env.DEED_PANEL_IDLE_MIN ?? 30) * 60 * 1000;
  const retire = () => shouldRetire({ streams, lastRequest, idle, now: Date.now() });
  const tick = Math.min(60 * 1000, Math.max(1000, idle / 2));
  const clock = setInterval(() => {
    if (!retire()) return;
    clearInterval(clock);
    server.close(() => {
      if (options.exit === false) return;
      process.exit(0);
    });
  }, tick);
  server.on("close", () => {
    clearInterval(clock);
    clearRuntime(process.pid);
  });
  server.listen(port, "127.0.0.1", () => {
    const actual = server.address().port;
    recordRuntime({ pid: process.pid, port: actual, at: new Date().toISOString() });
    console.log("deed hub · http://127.0.0.1:" + actual + "/");
    lastRequest = Date.now();
  });
  return server;
}
