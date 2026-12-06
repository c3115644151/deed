// notices: 事件驱动的那几句提醒。不进账本、不挡任何动作、不做常驻横幅——
// 它只在触发它的那条命令的输出里出现一次，跟 memoReminder 是同一类东西。
//
// 触发点：目标句成立、清单成立、签收、重新聚焦（含打开）——名字没定就提一次；
// 重新聚焦时备忘有正文也提一次；离开讨论阶段还没有计划文档，提一次。
import fs from "node:fs";
import { phaseOf } from "../core/policy/session.mjs";
import { memoReminder } from "./memo.mjs";
import { planOf } from "./session-dir.mjs";
import { rel } from "./store.mjs";

const NAME_POINTS = new Set(["open", "goal", "plan", "submit", "sign", "focus"]);

export function notices(root, session, when) {
  const out = [];
  if (!session) return out;
  if (!session.name?.text && NAME_POINTS.has(when))
    out.push("档案还没有名字：deed name \"一句话的档案名\"（定名之后目录名也跟着改；名字是检索的入口）");
  if (when === "focus" || when === "open") {
    const memo = memoReminder(root);
    if (memo) out.push(memo);
  }
  if ((when === "plan" || when === "submit") && phaseOf(session) !== "discuss") {
    const file = planOf(root, session);
    if (!fs.existsSync(file))
      out.push("计划文档还没有（可选）：" + rel(root, file) + " —— 讨论打算怎么做写在那里，空白不挡任何一步");
  }
  return out;
}

export const printNotices = (root, session, when) => {
  for (const line of notices(root, session, when)) console.log("  " + line);
};
