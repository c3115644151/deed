// cli/verbs/hub/restart.mjs：--restart。换号重启；号没被采纳就把原因原样交回去。
import { restartHub } from "../../hub.mjs";
import { reject } from "../../session.mjs";
import { portOf } from "./port.mjs";
import { urlOf } from "./now.mjs";

export default function restart(flags) {
  const port = portOf(flags);
  restartHub(port)
    .then((one) => {
      if (one.running) console.log("hub · " + urlOf(one));
      else reject(one.blocked.why + "（端口 " + one.blocked.port + "）");
    })
    .catch((error) => reject(error?.message ?? String(error)));
}
