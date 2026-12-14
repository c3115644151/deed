import fs from "node:fs";
import path from "node:path";
import { registerProject } from "../../lib/projects.mjs";
import { ROOT, parse, guard } from "../session.mjs";
import { hint, plain } from "./hub/hint.mjs";
import serve from "./hub/serve.mjs";
import stop from "./hub/stop.mjs";
import restart from "./hub/restart.mjs";
import run from "./hub/run.mjs";
import json from "./hub/json.mjs";

// hub: 一个端口的项目入口。每个项目仍只读自己的 .deed；这里不写任何项目事实。
//
// 一个动作一个模块（cli/verbs/hub/*.mjs）：这个文件只做分派（前台跑、停、换号重启、给脚本的 JSON、
// 默认那一支），端口怎么认（port.mjs）、hub 起没起（now.mjs）各只答一次。
export default function hub(argv) {
  const { flags } = parse(argv, "hub");
  guard(() => {
    if (flags.serve) return serve(flags);
    const current = path.join(ROOT, ".deed", "config.json");
    if (fs.existsSync(current)) registerProject(ROOT);
    // 默认这条路已经并入 deed panel：入口只有一格端口，登记与探活都归它。
    // 留在这里的是进程面（前台、换号、换代、停），以及 --json 给脚本用。
    if (plain(flags)) return hint();
    if (flags.stop) return stop();
    if (flags.restart) return restart(flags);
    if (flags.json) return json(flags);
    return run(flags);
  });
}
