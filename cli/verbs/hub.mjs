import fs from "node:fs";
import path from "node:path";
import { start } from "../../board/hub.mjs";
import { HUB_DEFAULT_PORT, registerProject, summaries } from "../../lib/projects.mjs";
import { hubNow, restartHub, startHub, stopHub } from "../hub.mjs";
import { ROOT, parse, guard, reject, fail } from "../session.mjs";

// hub: 一个端口的项目入口。每个项目仍只读自己的 .deed；这里不写任何项目事实。
export default function hub(argv) {
  const { flags } = parse(argv, "hub");
  guard(() => {
    if (flags.serve) {
      const port = Number(flags.port ?? HUB_DEFAULT_PORT);
      if (!Number.isInteger(port) || port < 0 || port > 65535) fail("端口要写成 0–65535 的整数：" + String(flags.port));
      start(port, (body) => {
        process.exitCode = 1;
        console.error(body);
      });
      return;
    }
    const current = path.join(ROOT, ".deed", "config.json");
    if (fs.existsSync(current)) registerProject(ROOT);
    // 默认这条路已经并入 deed panel：入口只有一格端口，登记与探活都归它。
    // 留在这里的是进程面（前台、换号、换代、停），以及 --json 给脚本用。
    if (!flags.serve && !flags.stop && !flags.restart && !flags.json && flags.port === undefined) {
      console.log("入口是 deed panel：登记这个工作区、确认那一格站着，再给 /p/<id>/ 的地址");
      console.log("  deed panel");
      console.log("  hub 这条命令留下进程面：--serve（前台跑）、--port <号>（换号）、--restart、--stop");
      return;
    }
    if (flags.stop) {
      stopHub()
        .then((one) => {
          console.log(one.stopped ? "hub 已停 · 端口 " + one.port : "hub 本来就没在跑");
        })
        .catch((error) => reject(error?.message ?? String(error)));
      return;
    }
    if (flags.restart) {
      const port = flags.port === undefined ? null : Number(flags.port);
      if (port !== null && (!Number.isInteger(port) || port < 0 || port > 65535)) fail("端口要写成 0–65535 的整数：" + String(flags.port));
      restartHub(port)
        .then((one) => {
          if (one.running) console.log("hub · " + urlOf(one));
          else reject(one.blocked.why + "（端口 " + one.blocked.port + "）");
        })
        .catch((error) => reject(error?.message ?? String(error)));
      return;
    }
    const port = flags.port === undefined ? null : Number(flags.port);
    if (port !== null && (!Number.isInteger(port) || port < 0 || port > 65535)) fail("端口要写成 0–65535 的整数：" + String(flags.port));
    if (flags.json) {
      hubNow()
        .then((now) => now.running ? now : startHub(port))
        .then((one) => {
          if (!one.running) return reject(one.blocked.why + "（端口 " + one.blocked.port + "）");
          console.log(JSON.stringify({ url: urlOf(one), port: one.port, pid: one.pid, projects: summaries() }, null, 2));
        })
        .catch((error) => reject(error?.message ?? String(error)));
      return;
    }
    hubNow()
      .then((now) => now.running ? now : startHub(port))
      .then((one) => {
        if (!one.running) return reject(one.blocked.why + "（端口 " + one.blocked.port + "）");
        // 点名的号没被采纳就别装作已经换过去了：一个进程只有一个号。
        if (port !== null && one.port !== port)
          return reject("hub 已经在端口 " + one.port + " 上跑着；要换到这个号：deed hub --restart --port " + port);
        console.log("hub · " + urlOf(one) + (one.movedFrom ? "（端口 " + one.movedFrom + " 上是面板，hub 用默认号的）" : ""));
        const rows = summaries();
        if (rows.length === 0) console.log("  还没有项目：deed projects add <path>，或进入项目运行 deed hub");
        else console.log("  " + rows.length + " 个项目 · " + rows.map((row) => row.name).join("、"));
      })
      .catch((error) => reject(error?.message ?? String(error)));
  });
}

const urlOf = (one) => "http://127.0.0.1:" + one.port + "/";
