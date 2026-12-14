// cli/verbs/hub/run.mjs：默认那一支。已经在跑就报它，没在跑就起一个，再说清有哪几个项目。
import { summaries } from "../../../lib/projects.mjs";
import { reject } from "../../session.mjs";
import { running, urlOf } from "./now.mjs";
import { portOf } from "./port.mjs";

export default function run(flags) {
  const port = portOf(flags);
  running(port)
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
}
