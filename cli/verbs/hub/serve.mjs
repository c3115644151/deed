// cli/verbs/hub/serve.mjs：--serve。前台跑一个入口，出错的话原样印出来、退出码非零。
import { start } from "../../../board/hub.mjs";
import { servePort } from "./port.mjs";

export default function serve(flags) {
  const port = servePort(flags);
  start(port, (body) => {
    process.exitCode = 1;
    console.error(body);
  });
}
