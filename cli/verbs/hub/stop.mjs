// cli/verbs/hub/stop.mjs：--stop。停了就说停在哪一格；本来没在跑也照实说。
import { stopHub } from "../../hub.mjs";
import { reject } from "../../session.mjs";

export default function stop() {
  stopHub()
    .then((one) => {
      console.log(one.stopped ? "hub 已停 · 端口 " + one.port : "hub 本来就没在跑");
    })
    .catch((error) => reject(error?.message ?? String(error)));
}
