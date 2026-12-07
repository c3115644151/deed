// policy/step/missing：清单在手上、还没落结论——只有这一种给座位。
// 审查随时可发起，不由系统在段完成时提醒：那是 agent 自己的判断（§17.3）。
import { freshBrief } from "../review/brief.mjs";

export const missingSeat = (session, segment, state, total) => {
  if (state !== "missing") return null;
  const handed = freshBrief(session, segment);
  if (handed) return { kind: "verdict-missing-fresh", segment, brief: handed.brief, total };
  return null;
};
