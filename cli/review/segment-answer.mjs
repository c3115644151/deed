// cli/review/segment-answer.mjs
// 段结论落在哪份清单上：结论回答的是交出去的那份卷子。卷子上的条目交完了就行，
// 卷子外新加的条目是下一份的事。撤没撤、清单与角色包还在不在、这一段在出门之后
// 又动没动，都在这里问完；判定本身立不立得住问 segment.mjs。
//
// 纯的：不读盘、不写盘、不印话。文件在不在由调用者传进来的 probe 回答。

import { tasksIn } from "../../core/policy/task.mjs";
import { lastBrief, sheetHolds } from "../../core/policy/review/brief.mjs";
import { segmentVerdict } from "./segment.mjs";
import { decided, refuse } from "./refusal.mjs";

export const segmentAnswerPlan = ({ flags, session, seg, probe, findings, rework, result }) =>
  decided(() => {
    const handed = lastBrief(session, seg.id);
    // 卷子上列的那几条才是这一份结论的对象；卷子外新加的条目进下一份。
    const onSheet = handed && Array.isArray(handed.tasks) && handed.tasks.length > 0 ? new Set(handed.tasks) : null;
    const waiting = tasksIn(session, seg).filter(
      (task) => task.status === "todo" && (onSheet === null || onSheet.has(task.id)),
    );
    // 先说人此刻该做的事：还有没交付的就先说这一句，再说缺清单。
    if (waiting.length > 0)
      refuse("段 " + seg.id + " 还有没交付的（" + waiting.map((task) => task.id).join("、") + "）：结论只能落在交付之后");
    if (!handed) refuse("这一段还没有清单：先 deed review --segment " + seg.id + " 出清单，再把结论落回来");
    if (handed.withdrawnAt !== undefined)
      refuse("这一段的那份清单已经撤回（" + handed.brief + "）：先 deed review --segment " + seg.id + " 重出一份，再落结论");
    if (!probe.exists(handed.brief))
      refuse("清单不在了（" + handed.brief + "）：先 deed review --segment " + seg.id + " 重出一份");
    // 角色包和清单成对交出去，结论回答的是两份一起。换掉角色包同样是一份没人读过的清单。
    if (handed.guide && !probe.exists(handed.guide))
      refuse("角色包不在了（" + handed.guide + "）：先 deed review --segment " + seg.id + " 重出一份");
    // 卷子上的条目在它出门之后被动过，这份清单就不再说现在的事。
    if (!sheetHolds(session, seg))
      refuse(
        "这一段在清单出过之后又动过（" + handed.brief + "）：结论只能回答清单上那几条，deed review --segment " +
          seg.id + " 另出一份再审",
      );
    const shape = segmentVerdict({
      verdict: flags.verdict,
      why: flags.why,
      result,
      bulk: flags["result-all"],
      findings,
      rework,
      session,
      seg,
      onSheet,
    });
    if (shape.refusal) refuse(shape.refusal);
    return {
      mode: flags.verdict === "pass" ? "segment-pass" : "segment-fail",
      verdict: flags.verdict,
      segment: seg.id,
      brief: handed.brief,
      briefDigest: handed.briefDigest,
      results: shape.results,
      findings: shape.findings,
      rework: shape.rework,
      gaveUp: shape.gaveUp,
      why: flags.why,
      scratch: handed.brief,
      extra: flags.verdict === "fail" ? { rework: shape.rework, why: flags.why } : {},
    };
  });
