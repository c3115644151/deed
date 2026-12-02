// policy/sign/notes：签收那一刻要说出来的几句话——不是拦，是让「这一次签收放过了什么」在眼前。
//
// 三句：没经过审查的段、带着走的未结项、这一期一条决定都没记。
// 前两句原来写死在面板那一层，命令面签收时看不到；放进 policy，两边说同一句。
import { exemptSegments } from "./exempt.mjs";
import { debt } from "./debt.mjs";

export const signNotes = (session) => {
  const notes = [];
  const unread = exemptSegments(session);
  if (unread.length > 0)
    notes.push("没经过审查 · " + unread.map((one) => (one.sealedWhy ? one.id + "（" + one.sealedWhy + "）" : one.id)).join("、"));
  const owed = debt(session);
  const list = (tasks) => tasks.map((one) => one.id).join("、");
  if (owed.deferred.length + owed.dropped.length > 0)
    notes.push("带着走的未结项 · 延后 " + (list(owed.deferred) || "（没有）") + " · 放弃 " + (list(owed.dropped) || "（没有）"));
  // 第四句：讨论态的那条规则（「讨论前维护已决/未决」）在这一期一次都没发生过。
  // 它不是拦：漂移的代价在验收这一刻可见，比靠 agent 自觉记一笔更有用。
  if ((session.decided ?? []).length === 0)
    notes.push("这一期一条决定都没记 · 讨论里定下来的东西没有留下来（deed decide 记一格）");
  return notes;
};
