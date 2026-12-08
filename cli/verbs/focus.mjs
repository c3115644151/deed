// focus: 把焦点移到某一份档案上（同时只有一份）。
//
// 归档的档案也能指回来：指回来就是接着用它，状态自己变回活跃——归档不是回收站，是"不再活跃"。
import { nameOf, sessionById } from "../../core/mechanisms/executors/session.mjs";
import { memoReminder } from "../../lib/memo.mjs";
import { ROOT, parse, guard, transact, fail } from "../session.mjs";

export default function focus(argv) {
  const { flags, words } = parse(argv, "focus");
  const id = String(words[0] ?? flags.session ?? "").trim();
  if (!id) fail("要指定哪一份档案：deed focus S02（deed sessions 列出已有档案）");
  guard(() => {
    const { doc } = transact(flags, () => ({ k: "focus", s: null, id }));
    const home = sessionById(doc, id);
    const name = nameOf(home);
    console.log("焦点 · " + home.id + (name === home.id ? "" : " · " + name));
    // 重新聚焦一份档案：名字没定、备忘有正文，都在这时候提一次（事件驱动的提醒，不是横幅）。
    if (!home.name) console.log("  这个名字还没定：deed name \"一句话的档案名\"（定名之后目录名也跟着改）");
    const memo = memoReminder(ROOT);
    if (memo) console.log("  " + memo);
  });
}
