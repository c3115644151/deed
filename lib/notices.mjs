// notices: 事件驱动的那几句提醒。不进账本、不挡任何动作、不做常驻横幅——
// 它只在触发它的那条命令的输出里出现一次，跟 memoReminder 是同一类东西。
//
// 触发点只有两个：开档与重新聚焦——名字没定就提一次；重新聚焦时备忘有正文也提一次。
// 写目标、出清单、签收是干活，末尾再念一遍名字，等于在成功回执里塞一句
// "你还有件事没做"——那是提醒，不是结果（实测连敲 goal、plan 时它连着出现）。
import { memoReminder } from "./memo.mjs";

// 名字只在「该起名字的那一刻」提：刚打开这一份、或重新聚焦到它的时候。
const NAME_POINTS = new Set(["open", "focus"]);

export function notices(root, session, when) {
  const out = [];
  if (!session) return out;
  if (!session.name?.text && NAME_POINTS.has(when))
    out.push("档案还没有名字：deed session --name \"一句话的档案名\"（定名后目录名同步修改）");
  if (when === "focus" || when === "open") {
    const memo = memoReminder(root);
    if (memo) out.push(memo);
  }
  // 计划文档「未写」这句话不在这里：它已经在 `deed state --full` 的单列里（缺什么一处说全）。
  // 可选的东西在每条命令后面催一遍，读到的人只会把它当噪音跳过。
  return out;
}

export const printNotices = (root, session, when) => {
  for (const line of notices(root, session, when)) console.log("  " + line);
};
