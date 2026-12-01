// cli/review/rebut: 执行者对着一条判定写一句解释。
// 它不改那条判定（判定是审查者给的结论，解释是作者的回答），也不要求先撤回清单：
// 两句话都在账本上，读的人看得见分歧在哪。
//
// 纯的：不读盘、不写盘、不印话。
import { openSegment } from "../../core/policy/segment.mjs";

export const rebutPlan = ({ flags, session }) => {
  const seg = flags.segment
    ? session.segments.find((one) => one.id === flags.segment)
    : openSegment(session);
  if (!seg) return { refusal: flags.segment ? "会话 " + session.id + " 里没有段 " + flags.segment : "现在没有待审的段" };
  if (!flags.on) return { refusal: "--rebut 要跟 --on T7 说清是对着哪一条说的" };
  const task = session.tasks.find((one) => one.id === flags.on);
  if (!task) return { refusal: "这一段里没有条目 " + flags.on + "：" + (session.tasks.filter((one) => one.segment === seg.id).map((one) => one.id).join("、") || "（一条都没有）") };
  if (task.segment !== seg.id)
    return { refusal: flags.on + " 不在 " + seg.id + " 上（它在 " + task.segment + "）：解释要对着你们正在说的那一段写" };
  if (!flags.why) return { refusal: "解释要写清凭什么：--why \"…\"" };
  return { mode: "rebut", segment: seg.id, on: flags.on, rebut: String(flags.rebut), why: String(flags.why) };
};
