// cli/verbs/hub/json.mjs：--json。给脚本的那一份：地址、端口、pid、项目清单。
import { summaries } from "../../../lib/projects.mjs";
import { reject } from "../../session.mjs";
import { running, urlOf } from "./now.mjs";
import { portOf } from "./port.mjs";

export default function json(flags) {
  running(portOf(flags))
    .then((one) => {
      if (!one.running) return reject(one.blocked.why + "（端口 " + one.blocked.port + "）");
      console.log(JSON.stringify({ url: urlOf(one), port: one.port, pid: one.pid, projects: summaries() }, null, 2));
    })
    .catch((error) => reject(error?.message ?? String(error)));
}
