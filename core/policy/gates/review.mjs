// policy/gates/review：开始审查这一格——有一段有可判的东西、手上没有一份在判，才由人按下。
//
// 该审哪一段只问 review/target（它认得"段关了也能回头看"）：面板闸、due 那一问、
// 页面渲染三处都问它，走散过一次——规则说能按、页面上没按钮。
import { awaitingVerdict } from "../../facts/review.mjs";
import { lastBrief } from "../review/brief.mjs";
import { sheetNow } from "../review/sheet-now.mjs";
import { reviewTarget } from "../review/target.mjs";
import { takingSegment } from "../segment.mjs";

export const reviewGate = (doc, session) => {
  if (!session) return { open: false, why: "还没有在推进的一期" };
  if (session.closeKind) return { open: false, why: "这一期已经结束" };
  // 手上有一份还没人回答：这一格此刻关着，但面板要能把路径再报一遍（reuse）。
  const handed = [...session.segments].reverse().find((one) => awaitingVerdict(session, one));
  if (handed)
    return { open: false, why: handed.id + " 的清单交出去了，正在判", reuse: lastBrief(session, handed.id)?.brief ?? "", segment: handed.id };
  const seg = reviewTarget(doc.config, session);
  if (!seg) {
    const head = takingSegment(session);
    return {
      open: false,
      why: head ? sheetNow(doc.config, session, head).why : "没有可判的段（审查是可选工具，跳过也行）",
    };
  }
  return { open: true, why: "", segment: seg.id, title: seg.id };
};
