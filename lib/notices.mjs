// notices: 事件驱动的那几句提醒。不进账本、不挡任何动作、不做常驻横幅——
// 它只在触发它的那条命令的输出里出现一次，跟 memoReminder 是同一类东西。
//
// 触发点：目标句成立、清单成立、签收、重新聚焦（含打开）——名字没定就提一次；
// 重新聚焦时备忘有正文也提一次；离开讨论阶段还没有计划文档，提一次。
import fs from "node:fs";
import { phaseOf } from "../core/mechanisms/executors/session.mjs";
import { memoReminder } from "./memo.mjs";
import { planOf } from "./session-dir.mjs";
import { rel } from "./store.mjs";

// 名字只在「该起名字的那一刻」提：开档、写目标、签收前。清单已经交上去那一刻
// 再念一遍，等于在成功回执里塞一句"你还有件事没做"——那是提醒，不是结果。
const NAME_POINTS = new Set(["open", "goal", "plan", "sign", "focus"]);

export function notices(root, session, when) {
  const out = [];
  if (!session) return out;
  if (!session.name?.text && NAME_POINTS.has(when))
    out.push("档案还没有名字：deed name \"一句话的档案名\"（定名后目录名同步修改）");
  if (when === "focus" || when === "open") {
    const memo = memoReminder(root);
    if (memo) out.push(memo);
  }
  // 计划文档同样只在"出清单"那一刻提一次：提交成功之后再说它，读者会以为这次交得不完整。
  if (when === "plan" && phaseOf(session) !== "discuss") {
    const file = planOf(root, session);
    if (!fs.existsSync(file))
      out.push("计划文档未写（可选）：" + rel(root, file) + " 用于记录讨论拟定的做法；未写不影响任何动作");
  }
  return out;
}

export const printNotices = (root, session, when) => {
  for (const line of notices(root, session, when)) console.log("  " + line);
};
