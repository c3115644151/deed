// policy/gates/review：开始审查这一格——收活的那一段有新改动、没人在判，才由人按下。
//
// 「收活的那一段」只由 takingSegment 说（清单排在后头的段不算）：面板闸、这条闸、页面渲染
// 三处都问它，走散过一次——规则说能按、页面上没按钮。
import { awaitingVerdict } from "../../facts/review.mjs";
import { lastBrief } from "../review/brief.mjs";
import { segmentById } from "../../facts/segment.mjs";
import { sheetNow } from "../review/sheet-now.mjs";
import { takingSegment } from "../segment.mjs";

// 手里那一份交出去、还没人回答：这一段此刻在判，按钮不该亮。
const handOut = (session, segmentId) => awaitingVerdict(session, segmentById(session, segmentId));

export const reviewGate = (doc, session) => {
  if (!session) return { open: false, why: "还没有在推进的一期" };
  if (session.closeKind) return { open: false, why: "这一期已经结束" };
  const seg = takingSegment(session);
  if (!seg) return { open: false, why: "没有正在做的段" };
  // 已经有一份在手上：这一格此刻开着，但按下去不该再写一份——那一下只是把路径再报一遍。
  // 这件事由闸表带出来（reuse），面板照着回执，不另判一次。
  if (handOut(session, seg.id))
    return { open: false, why: seg.id + " 的清单交出去了，正在判", reuse: lastBrief(session, seg.id)?.brief ?? "", segment: seg.id };
  // 能不能出一份新清单只问 sheet-now 一处（与"谁该起审查者"同一个判断）。
  const now = sheetNow(doc.config, session, seg);
  if (!now.ok) return { open: false, why: now.why };
  return { open: true, why: "", segment: seg.id, title: seg.id };
};
