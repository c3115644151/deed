// serve: the same page, live. GET only, one port, no writes, no build step.
// The page is rendered per request from the ledger, so a browser refresh can
// never show something the shell command would not.
//
// 这个文件只做两件事：认出这是哪一条路（下面六行），把端口看住（start）。
// 每条路自己要做什么在 board/routes/<路>.mjs——拆的是路由，不是判断。
import http from "node:http";
import { launch } from "../lib/proc.mjs";
import { buildNow, clearPanel, recordPanel } from "../lib/panel.mjs";
import { buildCached } from "./routes/shared.mjs";
import { retireRoute } from "./routes/retire.mjs";
import { metaRoute } from "./routes/meta.mjs";
import { gateRoute } from "./routes/gate.mjs";
import { pageRoute } from "./routes/page.mjs";
import { pulseRoute } from "./routes/pulse.mjs";
import { stateRoute } from "./routes/state.mjs";
import { eventsRoute } from "./routes/events.mjs";
export { identity } from "./routes/shared.mjs";

// 一条打开的 SSE 流就是「有人在看」：页面连着，人可能在读，不能按闲置收摊。
// 没有连接时，最后一次请求过了 idle 这么久就该退。
export const shouldRetire = ({ streams, lastRequest, idle, now }) => streams === 0 && now - lastRequest >= idle;

export function handler(root, onRequest = () => {}, onRetire = null, onStream = null) {
  return (req, res) => {
    onRequest();
    const url = new URL(req.url, "http://localhost");
    const ctx = { req, res, url, root, onStream, onRetire };
    // 让位与「这个进程是谁」在读写分岔之前：它们与页面无关。
    if (retireRoute(ctx) || metaRoute(ctx)) return;
    if (gateRoute(ctx)) return;
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { allow: "GET, HEAD, POST /gate", "content-type": "text/plain; charset=utf-8" });
      res.end("只读：这个面板只收 /gate 这一处写入\n");
      return;
    }
    if (pageRoute(ctx) || pulseRoute(ctx) || stateRoute(ctx) || eventsRoute(ctx)) return;
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("只有 / 、/pulse、/pulse.json、/state、/events\n");
  };
}
export function start(root, port, onFatal = null, options = {}) {
  let lastRequest = Date.now();
  // 开着页面看的人：SSE 连着就不算闲。它按连接数算，不按请求算——
  // 一条一直连着的 SSE 每 25 秒才写一个 ping，那些 ping 不该被当成请求来续命，
  // 但连接本身在，就是"有人在看"这件事实。
  let streams = 0;
  const server = http.createServer(
    handler(
      root,
      () => {
        lastRequest = Date.now();
      },
      // 让位：由起它的人决定怎么收场。后台拉起来的那个进程直接退；跑在测试里时只关服务，
      // 不把整个测试进程带走。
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
  // 一个工作区只有一个面板，一个面板只占一格端口：这条页面是你收藏的那一条地址。
  // 号被占着就不再换号——换号意味着同时开着两个面板，而"看哪一条"从此变成一个要靠记忆的
  // 问题。占着的时候只有一句该说：这个号在谁手里、要不要把它关掉。
  server.on("error", (error) => {
    if (error.code !== "EADDRINUSE") throw error;
    const body = `deed: 端口 ${port} 被占着，面板不再换号（一个工作区只留一个面板）\n` +
      `  先看清它是谁：curl http://127.0.0.1:${port}/__deed\n` +
      `  是旧面板：deed panel --stop   不是：把它关掉，或改设置里的 board.port\n`;
    // 有人在等这条消息（serve 动词、测试）：交给他，由他决定怎么收场；
    // 没人等（后台拉起来的进程）就自己退，别占着不走。
    if (onFatal) {
      onFatal(body);
      return;
    }
    console.error(body);
    process.exit(1);
  });
  // 面板闲着自己退：它是手动起的一格页面，没有理由在没人看的时候一直占着一格端口。
  // 有人连着（SSE）不算闲，所以按"最后一次请求"算，不按"最后一个页面"算。
  // 代码换过之后，这个进程手里的渲染是旧的：它自己换掉自己，端口不动。
  // 以前靠"下一条命令发现指纹不符再重启"，可那条命令如果拿不到这个号（比如旧进程还活着），
  // 就只能再开一个——于是两个面板并存。让在位的那一个自己换代，这事就没有第二种结局。
  const buildAtStart = buildNow();
  const auto = setInterval(() => {
    if (buildCached() === buildAtStart) return;
    clearInterval(auto);
    clearInterval(clock);
    server.close(() => {
      clearPanel(root, process.pid);
      const child = launch(process.execPath, [process.argv[1] ?? "", "serve", "--port", String(port)], {
        cwd: root,
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      });
      child.unref();
      process.exit(0);
    });
  }, 2000);

  const idle = Number(process.env.DEED_PANEL_IDLE_MIN ?? 30) * 60 * 1000;
  // 该不该收摊是一个判断，节拍只是它多久看一次：抽出来，才能不必靠真实时间验它。
  const retire = () => shouldRetire({ streams, lastRequest, idle, now: Date.now() });
  // 检查间隔随 idle 缩短：生产是 60 秒一次，测试把 idle 调短时也能很快看到结果，
  // 不必为了一个退出分支等上一分钟。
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
    clearInterval(auto);
    clearPanel(root, process.pid);
  });
  const ready = () => {
    const actual = server.address().port;
    // 记号写给下一條命令读：它要凭这个知道页面已经在，不再拉第二个。
    // 记号里带上模块指纹：改了面板代码之后，下一条命令据此把旧的换掉，
    // 不必有人记得"改完要重启"。
    recordPanel(root, { pid: process.pid, port: actual, build: buildNow() });
    lastRequest = Date.now();
    console.log(`契约页 http://127.0.0.1:${actual}`);
    console.log("  只读 + 两个闸：命令由人执行；页面上只有开始审查与签收能写账本，按下去记下谁、什么时候");
  };
  server.listen(port, "127.0.0.1", ready);
  return server;
}
