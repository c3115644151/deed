// policy/step/pin: 要审的段里，交付没记下文件——先补上它，清单才有东西可判。
import { needsReview } from "../review/gate.mjs";
import { unpinned } from "../task.mjs";


export const pinSeat = (config, session, segment, state) => {
  if (state === "fail") return null;
  if (!needsReview(config, session, segment)) return null;
  const bare = unpinned(session, segment);
  if (bare.length === 0) return null;
  return { kind: "pin-files", bare };
};
