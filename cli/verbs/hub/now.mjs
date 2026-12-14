// cli/verbs/hub/now.mjs：hub 现在在不在——在就报它，不在就起来一个。
import { hubNow, startHub } from "../../hub.mjs";

export const running = (port) => hubNow().then((now) => (now.running ? now : startHub(port)));

export const urlOf = (one) => "http://127.0.0.1:" + one.port + "/";
