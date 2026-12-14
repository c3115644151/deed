// cli/review/submit.mjs
// --submit 走文档：找到这一段最新一份还没被回答的清单，读它的结论文件，校验，交回一份 plan。
// 文件里写错了整批拒、一条都不落，并指出是文件里哪一行。
//
// 纯的：不读盘、不写盘、不印话。文件在不在、读出来是什么，都由 verb 传进来的端口回答；
// 找哪一段哪一份在 submit/find，读与对账在 submit/check，这里只按顺序把它们串成 plan 或拒绝。
import { tasksIn } from "../../core/policy/task.mjs";
import { resultsShape, undelivered } from "../../core/policy/review/shape.mjs";
import { decided, refuse } from "./refusal.mjs";
import { findSheet, requireFiles } from "./submit/find.mjs";
import { checkAnswer } from "./submit/check.mjs";

export const submitPlan = ({ flags, session, probe, read }) =>
  decided(() => {
    if (flags.withdraw) refuse("--submit 与 --withdraw 是两件事：回答一份清单，或者撤回它，一次只做一件");
    if (flags.why) refuse("--why 不再跟 --submit 一起用：结论的理由写在结论文件的「为什么」里");
    const { seg, handed } = findSheet({ flags, session });
    // 卷子上列的那几条才是这一份结论的对象；卷子外新加的条目进下一份。
    const onSheet = Array.isArray(handed.tasks) && handed.tasks.length > 0 ? new Set(handed.tasks) : null;
    const inScope = tasksIn(session, seg);
    const door = undelivered({ subject: "段 " + seg.id, inScope, sheet: onSheet });
    if (!door.ok) refuse(door.why);
    requireFiles({ seg, handed, probe });

    const { said, results } = checkAnswer({ session, seg, onSheet, file: handed.answer, read });
    const shaped = resultsShape({
      session,
      verdict: said.conclusion,
      results,
      inScope,
      sheet: onSheet,
      rework: null,
    });
    if (!shaped.ok) refuse(shaped.why);

    // 上一份不合格点名的条目里被放弃的那些：没有交付可结清，但这件事要进账本。
    const standing = session.reviews
      .filter((one) => one.voidedAt === null && one.scope === "segment" && one.segment === seg.id)
      .slice(-1)[0];
    const gaveUp =
      said.conclusion === "pass" && standing && standing.verdict === "fail"
        ? (standing.rework ?? [])
            .map((taskId) => session.tasks.find((one) => one.id === taskId))
            .filter((one) => one && one.status === "dropped")
        : [];
    return {
      mode: "segment-log",
      verdict: said.conclusion,
      segment: seg.id,
      brief: handed.brief,
      answer: handed.answer,
      results: said.conclusion === "skip" ? [] : results,
      findings: said.supplements,
      // 新行不单独写 rework：它由 unmet 推出来；这里只用于当场印话。
      rework: results.filter((one) => one.verdict === "unmet").map((one) => one.id),
      why: said.why,
      gaveUp,
      scratch: handed.brief,
    };
  });
