// cli/review/segment-door.mjs
// 这一段的门开没开：段号在不在、封没封、轮到没轮到、是不是已经在等判决。
// 关着的门后面没有"出清单"也没有"落结论"——所以这三件先问这一处。
//
// 纯的：不读盘、不写盘、不印话。

import { openSegment, takingSegment } from "../../core/policy/segment.mjs";
import { verdictStands } from "../../core/policy/review/stands.mjs";
import { sealedVerdict } from "../../core/policy/review/shape.mjs";
import { decided, refuse } from "./refusal.mjs";

export const segmentDoor = ({ flags, session }) =>
  decided(() => {
    const seg = flags.segment ? session.segments.find((one) => one.id === flags.segment) : openSegment(session);
    if (!seg)
      refuse(
        flags.segment
          ? "会话 " + session.id + " 里没有段 " + flags.segment + "：账本里的段是 " + (session.segments.map((one) => one.id).join("、") || "（一个都没有）")
          : "现在没有待审的段",
      );
    const shut = sealedVerdict({ segment: seg });
    if (!shut.ok) refuse(shut.why);
    // 排在后头的段还没轮到：前一段判过、它接过活，才谈得上审它。
    const take = takingSegment(session);
    if (seg.plannedAt !== null && seg.closedAt === null && take && take.id !== seg.id)
      refuse(
        "段 " + seg.id + " 还没轮到：现在收活的是 " + take.id +
          "（清单里这一节是排好的下一段，它只记条目；前面那段判过、关闭之后这一段才接过活）",
      );
    // 审查通过、而且判的还是现在这份内容：这一段在等你判决，再落一份结论等于重判一遍。
    if (verdictStands(session, seg))
      refuse("段 " + seg.id + " 的审查已经通过了，在等你判决：结论已经落过，判完这一段才动");
    return { seg };
  });
