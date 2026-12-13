import { registerProject, projectId, readHub } from "../../lib/projects.mjs";
import { restartHub, startHub, stopHub } from "../hub.mjs";
import { ROOT, parse, reject, guard } from "../session.mjs";

// 面板不是「一个工作区一个进程」了：一格端口服务所有已登记项目（board/hub.mjs 一直是多项目的），
// 这一条命令只做两件事——把这个工作区登记进名单，确认那一格站着——然后给它自己的入口地址。
// 单独预览一份账本仍然有：deed serve --port <号>（不起 hub，只服务当前目录）。
export default function panel(argv) {
  const { flags } = parse(argv, "panel");
  guard(() => {
    const go = async () => {
      if (flags.stop) {
        const one = await stopHub();
        console.log(one.stopped ? "入口已停 · 端口 " + one.port + "（它服务的是所有已登记项目）" : "入口本来就没在跑");
        return;
      }
      const entry = registerProject(ROOT);
      const one = flags.restart ? await restartHub() : await startHub();
      if (!one.running) {
        reject(one.blocked?.why ?? "入口没有站起来");
        return;
      }
      const id = projectId(ROOT);
      if (one.movedFrom) console.log("  " + one.movedFrom + " 是某个项目的预览号（deed serve 那一格）：入口让到 " + one.port + "，两个号不再共用同一个数");
      console.log("入口 · http://127.0.0.1:" + one.port + "/ · 这个工作区 " + id + " · http://127.0.0.1:" + one.port + "/p/" + id + "/");
      console.log("  一格端口服务所有已登记项目（" + readHub().projects.length + " 个）；本工作区已经登记，换代码之后入口自己换代，号不变。");
      console.log("  只想看这一份账本、不起入口：deed serve --port <号>");
      if (flags.restart) console.log("  已换代 · 同一个号上的入口换成了这一份代码");
    };
    go().catch((err) => reject(err?.message ?? String(err)));
  });
}
