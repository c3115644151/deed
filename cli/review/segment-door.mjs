// cli/review/segment-door.mjs
// 这一段的门开没开：段号在不在、轮到没轮到、是不是已经判过。
// 已经交完活（段关了）不是拒绝的理由：审查是回头的工具，它不锁段，也不挡签收。
//
// 纯的：不读盘、不写盘、不印话。

import { awaitingVerdict } from "../../core/facts/review.mjs";
import { takingSegment } from "../../core/policy/segment.mjs";
import { verdictStands } from "../../core/policy/review/stands.mjs";
import { reviewTarget } from "../../core/policy/review/target.mjs";
import { unjudgedIn } from "../../core/policy/review/unjudged.mjs";
import { notYet } from "../../core/policy/gate/queued.mjs";
import { decided, refuse } from "./refusal.mjs";

export const segmentDoor = ({ flags, session, config }) =>
  decided(() => {
    // 不写段号：已发出的那份还没人回答的清单就是「此刻这一段」——撤回、写结论都先找它；
    // 没有在手上的，才问「该给哪一段出一份新的」（review/target）——段关了也能回头看。
    const handed = [...session.segments].reverse().find((one) => awaitingVerdict(session, one)) ?? null;
    // 审查不绑段：点不点段名，范围都落在「这一段交付过的条目」上。
    // 没有在已发出的清单时，默认取当前这一段（接收交付的那一段；都关了取最后一段）。
    const seg = flags.segment
      ? session.segments.find((one) => one.id === flags.segment)
      : handed ?? session.segments.at(-1) ?? reviewTarget(config, session);
    if (!seg)
      refuse(
        flags.segment
          ? "会话 " + session.id + " 里没有段 " + flags.segment + "：账本里的段是 " + (session.segments.map((one) => one.id).join("、") || "（一个都没有）")
          : "这个会话还没有段：先 deed plan 与 deed submit 把活立起来",
      );
    // 排在后头的段还没轮到：前一段判过、它接过活，才谈得上审它。
    const take = takingSegment(session);
    if (seg.plannedAt !== null && seg.closedAt === null && take && take.id !== seg.id)
      refuse(notYet(seg.id, take.id));
    // 结论记录在账本上、而且判的还是现在这份内容：再落一份等于重判一遍。
    // 但结论落下之后又加进来的条目还没被判过——那就要一份新结论，只判它们（D11）。
    if (verdictStands(session, seg) && unjudgedIn(session, seg).length === 0)
      refuse("段 " + seg.id + " 的结论已经落过、判的还是现在这份内容：再落一份等于重判一遍");
    return { seg };
  });
