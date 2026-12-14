// settings: 这个工作区的开关——现在各是什么、改它敲哪条命令、改完落在哪里。
//
// 读是常态：不带参数时把每一格印出来，没写过设置的工作区印的是默认值。
// 写只有一个入口：一条 config.change 进账本，再把 .deed/config.json 写成账本那一份的镜像。
// 盘上那份是镜像，不是规则——规则只从账本重放出来（与 init 同一条路）。
//
// 一个动作一个模块（cli/verbs/settings/*.mjs）：这个文件只做分派。读与写挤在一处时（21 个分支），
// 读的人要在一屏里跨两件事找自己那一支；拆开之后每一支只答一个问题，加一格也不用改别人。
import { guard, parse, load } from "../session.mjs";
import show from "./settings/show.mjs";
import write from "./settings/write.mjs";

export default function settings(argv) {
  const { flags, words } = parse(argv, "settings");
  guard(() => {
    const { doc } = load();
    const key = String(words[0] ?? "").trim();
    if (!key) return show(doc);
    return write({ flags, words, doc, key });
  });
}
