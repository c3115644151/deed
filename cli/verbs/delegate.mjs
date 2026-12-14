// delegate: 把当前接收交付的那一段里的几条活交给一个 worker。
// 任务包是条目子集，不是段；它只绑定一个段，不能跨段、不能替段决定验收。
// 只读清单/账本；--prompt 打印任务包，--spawn 把任务包放进适配器的队列。
//
// 一个动作一个模块（cli/verbs/delegate/*.mjs）：这个文件只做分派。四条路挤在一处时（24 个分支），
// 读的人要在一屏里跨四条路找自己那一支；拆开之后每一支只答一个问题，加一支也不用改别人。
import { takingSegment } from "../../core/policy/segment.mjs";
import { guard, parse, load } from "../session.mjs";
import { pick } from "./delegate/shared.mjs";
import choose from "./delegate/candidates.mjs";
import packageOf from "./delegate/package.mjs";
import show from "./delegate/show.mjs";

export default function delegate(argv) {
  const { flags } = parse(argv, "delegate");
  guard(() => {
    const { doc } = load();
    const session = pick(doc, flags);
    const take = takingSegment(session);
    const rows = choose(session, take, flags);
    if (flags.spawn || flags.prompt) return packageOf({ flags, session, take, rows });
    show({ flags, session, take, rows });
  });
}
