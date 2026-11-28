// cli/review/segment.mjs
// 段审的结论。--result-all 给全体一个判定，逐条的写在后面改口；--rework 只跟 fail 一起用；
// 通过或不通过都要逐条有判定。判定只认这一段里的条目：别的段的条目在这里判不了。
//
// 纯的：不读盘、不写盘、不印话。逐条判定的形状在 results.mjs，这里只问
// "这一句结论立不立得住、要退回哪几条、哪几条已经没有交付可结清"。

import { tasksIn } from "../../core/policy/task.mjs";
import { settledSince } from "../../core/facts/task.mjs";
import { decided, refuse } from "./refusal.mjs";
import { segmentResults } from "./results.mjs";

export const segmentVerdict = ({ verdict, why, result, bulk, findings, rework, session, seg, onSheet }) =>
  decided(() => {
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
    // 通过或不通过都要逐条有判定：没退回的那些在这一次里是 met，下一次重审沿用它，
    // 不必把整段再判一遍。自上次判定以来没动过的条目（清单里"判定沿用"那一节）
    // 可以不写——它那一判还是对它下的。
    {
      const judged = new Set(results.map((one) => one.id));
      const bare = tasksIn(session, seg)
        .filter((task) => onSheet === null || onSheet.has(task.id))
        .filter((task) => task.status !== "dropped" && task.status !== "deferred")
        .filter((task) => !judged.has(task.id))
        .filter((task) => settledSince(session, task) === null)
        .map((task) => task.id);
      if (bare.length > 0)
        refuse(
          (verdict === "pass" ? "pass " : "不合格") +
            "要每条都判过：" + bare.join("、") + " 还没有判定（--result " + bare[0] + "=met 这样逐条写；" +
            "清单里「判定沿用」那一节可以不写）",
        );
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
