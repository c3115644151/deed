// cli/review/segment-door.mjs
// 这一段的门开没开：段号在不在、封没封、轮到没轮到、是不是已经在等判决。
// 关着的门后面没有"出清单"也没有"落结论"——所以这三件先问这一处。
//
// 纯的：不读盘、不写盘、不印话。

import { openSegment, takingSegment } from "../../core/policy/segment.mjs";
import { verdictStands } from "../../core/policy/review/stands.mjs";
import { unjudgedIn } from "../../core/policy/gates/judgement.mjs";
import { sealedVerdict } from "../../core/policy/review/shape.mjs";
import { notYet } from "../../core/policy/gate/queued.mjs";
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
      refuse(notYet(seg.id, take.id));
    // 审查通过、而且判的还是现在这份内容：这一段在等你判决，再落一份结论等于重判一遍。
    // 但通过之后又加进来的条目还没被判过——那就要一份新结论，只判它们（D11）。
    if (verdictStands(session, seg) && unjudgedIn(session, seg).length === 0)
      refuse("段 " + seg.id + " 的审查已经通过了，在等你判决：结论已经落过，判完这一段才动");
    return { seg };
  });
