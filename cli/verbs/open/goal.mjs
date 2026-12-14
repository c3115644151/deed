// cli/verbs/open/goal.mjs：开档时一起写下的目标句——第二笔事件，指向刚开出来的那个号。
import { sessionById } from "../../../core/mechanisms/executors/session.mjs";
import { printNotices } from "../../../lib/notices.mjs";
import { ROOT, transact } from "../../session.mjs";

export default function goal({ flags, id, text }) {
  const { doc: aimed } = transact(flags, () => ({ k: "goal.set", s: id, text, by: "agent" }));
  console.log(
    "  目标 · " + text + " · 下一步 deed task add \"标题\" --criteria '期望：…' 写第一条（改清单再 deed submit 也成立；原文由钩子记录）",
  );
  // 开了新档案就是「开档」这一刻，哪怕这条命令也把目标写了：名字该在这里提一次。
  printNotices(ROOT, sessionById(aimed, id), "open");
}
