// cli/review/segment.mjs
// 段审的结论。--result-all 给全体一个判定，逐条的写在后面改口；--rework 只跟 fail 一起用；
// 通过或不通过都要逐条有判定。判定只认这一段里的条目：别的段的条目在这里判不了。
//
// 纯的：不读盘、不写盘、不印话。逐条判定的形状在 results.mjs，这里只问
// "这一句结论立不立得住、要退回哪几条、哪几条已经没有交付可结清"。

import { tasksIn } from "../../core/policy/task.mjs";
import { decided, refuse } from "./refusal.mjs";
import { segmentResults } from "./results.mjs";
import { resultsShape } from "../../core/policy/review/shape.mjs";

export const segmentVerdict = ({ verdict, why, result, bulk, findings, rework, session, seg, onSheet }) =>
  decided(() => {
    // 先问结论是哪一种：不认的值在后面会被当成「不合格」去要求逐条判定，
    // 报出来的话就跑到别的问题上去了。
    if (verdict !== "pass" && verdict !== "fail")
      refuse('结论只有两种：--verdict pass 或 --verdict fail；想留意见就写在 --finding "…" 里，它是同一份结论的正文');
    const shaped = segmentResults({ result, bulk, session, seg });
    if (shaped.refusal) refuse(shaped.refusal);
    const { results } = shaped;
    // 一条结论要么放行，要么说清哪几条要重做。不合格而不点名，接到结论的人
    // 只能回来猜——那是把判断留给没看过活的人。
    if (verdict === "fail") {
      if (rework.length === 0) refuse("不合格要点名要重做的条目：--rework T1,T2（不点名的结论没人能接）");
      if (!why) refuse('不合格要说清为什么：--why "一句话总结"（具体问题写在 --finding 里）');
    } else if (rework.length > 0) {
      refuse("--rework 只跟 --verdict fail 一起用：pass 的意思是这一段过了，没有要退回的条目");
    }
    // 逐条判定齐不齐只问一处（policy/review/shape）：重放拿它拒行，这里拿它在记账之前拒人。
    {
      const shaped = resultsShape({ session, verdict, results, inScope: tasksIn(session, seg), sheet: onSheet, rework });
      if (!shaped.ok) refuse(shaped.why);
    }
    // 上一份不合格点名的条目里，被放弃的那些没有交付可结清：结论不是"改好了"，
    // 而是"这件事改主意不做了"。在落结论的地方说出来，下一个读账本的人才知道。
    const standing = session.reviews
      .filter((one) => one.voidedAt === null && one.scope === "segment" && one.segment === seg.id)
      .slice(-1)[0];
    const gaveUp =
      verdict === "pass" && standing && standing.verdict === "fail"
        ? (standing.rework ?? [])
            .map((id) => session.tasks.find((one) => one.id === id))
            .filter((one) => one && one.status === "dropped")
        : [];
    return { results, findings, rework, gaveUp };
  });
